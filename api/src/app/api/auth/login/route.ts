import { NextResponse } from 'next/server';
import { eq, lt } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { profiles, profileSessions } from '@/db/schema';
import { readJson, route, str } from '@/lib/http';
import { hashToken, newSessionToken, verifyPassword } from '@/lib/password';
import { expiraEm } from '@/lib/profile';
import { enderecoDeQuemPediu } from '@/lib/auth';
import { estaTravado, limparErros, registrarErro } from '@/lib/tentativas';

// POST /api/auth/login — body: { name, password } -> { token, profile }
export const POST = route(async (req) => {
  const body = await readJson(req);
  const name = str(body, 'name')!;
  const password = str(body, 'password')!;

  // Trava de força bruta ANTES de conferir a senha: cada tentativa custa
  // 210 mil iterações de PBKDF2, então um ataque também derrubaria o servidor
  // de tanto trabalho — e não só quebraria a senha.
  // Duas travas: por perfil e por endereço. A do perfil segura quem insiste
  // numa senha; a do endereço segura quem varre nomes — agora que o site
  // chama esta rota sem a chave do app, qualquer um na internet consegue.
  const porEndereco = `ip:${enderecoDeQuemPediu(req)}`;
  const [travaPerfil, travaEndereco] = await Promise.all([
    estaTravado(name),
    estaTravado(porEndereco),
  ]);
  const trava = travaPerfil.faltam >= travaEndereco.faltam ? travaPerfil : travaEndereco;
  if (trava.travado) {
    const minutos = Math.ceil(trava.faltam / 60);
    return NextResponse.json(
      {
        error: `muitas tentativas — espere ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}`,
        retryAfter: trava.faltam,
      },
      { status: 429, headers: { 'Retry-After': String(trava.faltam) } },
    );
  }

  const db = getDb();
  const [perfil] = await db.select().from(profiles).where(eq(profiles.name, name));

  // Mesma resposta pra perfil inexistente e senha errada: não entrega quais
  // perfis existem. E verifica a senha mesmo sem perfil, pra o tempo de
  // resposta não denunciar a diferença.
  const hashAlvo = perfil?.passwordHash ?? 'pbkdf2$210000$AAAAAAAAAAAAAAAAAAAAAA==$AAAA';
  const ok = await verifyPassword(password, hashAlvo);

  if (!perfil || !ok) {
    await Promise.all([registrarErro(name), registrarErro(porEndereco)]);
    return NextResponse.json({ error: 'perfil ou senha inválidos' }, { status: 401 });
  }

  await Promise.all([limparErros(name), limparErros(porEndereco)]);

  // Faxina das sessões VENCIDAS — só as vencidas. Apagar as válidas aqui
  // deslogaria seus outros aparelhos a cada login, e elas já não abrem porta
  // nenhuma, porque a validade é conferida em toda leitura. O que elas fazem é
  // acumular, e tabela que só cresce vira outro problema.
  await db.delete(profileSessions).where(lt(profileSessions.expiresAt, new Date()));

  const token = newSessionToken();
  await db.insert(profileSessions).values({
    tokenHash: await hashToken(token),
    profileId: perfil.id,
    expiresAt: expiraEm(),
  });

  return NextResponse.json({ token, profile: { id: perfil.id, name: perfil.name } });
});

import { NextResponse } from 'next/server';
import { and, eq, gt } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { profiles, watchCodes, watchSessions } from '@/db/schema';
import { BadRequest, readJson, route, str } from '@/lib/http';
import { hashToken, newSessionToken } from '@/lib/password';
import { PREFIXO_RELOGIO, expiraEm } from '@/lib/profile';
import { SESSAO_DO_RELOGIO_DIAS } from '@/lib/relogio';
import { enderecoDeQuemPediu } from '@/lib/auth';
import { estaTravado, limparErros, registrarErro } from '@/lib/tentativas';

// POST /api/relogio/parear — body: { codigo } -> { token, profile }
//
// Rota de ENTRADA (o relógio ainda não tem sessão). O relógio não tem login
// próprio: ele troca o código que o celular mostrou por uma sessão RESTRITA do
// mesmo perfil. Contra quem tenta adivinhar: 6 dígitos, 5 minutos de vida,
// uso único, e a mesma trava por endereço do login.
export const POST = route(async (req) => {
  const body = await readJson(req);
  const codigo = str(body, 'codigo')!.replace(/\D/g, '');
  if (codigo.length !== 6) throw new BadRequest('o código tem 6 números');

  const porEndereco = `relogio:${enderecoDeQuemPediu(req)}`;
  const trava = await estaTravado(porEndereco);
  if (trava.travado) {
    const minutos = Math.ceil(trava.faltam / 60);
    return NextResponse.json(
      { error: `muitas tentativas — espere ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}` },
      { status: 429, headers: { 'Retry-After': String(trava.faltam) } },
    );
  }

  const db = getDb();
  const hash = await hashToken(codigo);
  // Apaga ao ler: o mesmo código nunca abre duas sessões.
  const [achado] = await db
    .delete(watchCodes)
    .where(and(eq(watchCodes.codeHash, hash), gt(watchCodes.expiresAt, new Date())))
    .returning();

  if (!achado) {
    await registrarErro(porEndereco);
    return NextResponse.json({ error: 'código inválido ou vencido — gere outro no celular' }, { status: 401 });
  }
  await limparErros(porEndereco);

  const token = PREFIXO_RELOGIO + newSessionToken();
  await db.insert(watchSessions).values({
    tokenHash: await hashToken(token),
    profileId: achado.profileId,
    expiresAt: expiraEm(SESSAO_DO_RELOGIO_DIAS),
  });
  const [perfil] = await db
    .select({ id: profiles.id, name: profiles.name })
    .from(profiles)
    .where(eq(profiles.id, achado.profileId));

  return NextResponse.json({ token, profile: perfil });
});

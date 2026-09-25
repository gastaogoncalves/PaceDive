import { NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { profiles } from '@/db/schema';
import { BadRequest, readJson, route, str } from '@/lib/http';
import { hashPassword, validarSenha } from '@/lib/password';
import { currentProfileId } from '@/lib/profile';
import { barrarSeLotado } from '@/lib/cadastro';

// GET /api/profiles — só id e nome. O hash da senha NUNCA sai daqui.
//
// Exige sessão: serve pra trocar de perfil DEPOIS de entrar, não pra
// descobrir quem existe antes. A tela de login usa /api/auth/existe, que
// responde só se há algum perfil — sem dizer quais.
export const GET = route(async (req) => {
  // Compatibilidade com o APK antigo, que ainda chama esta rota na tela de
  // login e trava se ela falhar. Sem sessão ele recebe um marcador sem nome:
  // a tela dele entende "existe um perfil, peça nome e senha" e o login segue
  // funcionando, sem que nome nenhum saia daqui.
  //
  // Pode sair quando o APK novo estiver instalado — ele usa /api/auth/existe.
  try {
    await currentProfileId(req);
  } catch {
    const [algum] = await getDb().select({ id: profiles.id }).from(profiles).limit(1);
    return NextResponse.json(algum ? [{ id: 0, name: '' }] : []);
  }

  const rows = await getDb()
    .select({ id: profiles.id, name: profiles.name })
    .from(profiles)
    .orderBy(asc(profiles.id));
  return NextResponse.json(rows);
});

// POST /api/profiles — body: { name, password }
//
// Cadastro aberto (pedido do dono: quem usa o site pelo iPhone precisa
// conseguir se registrar). Quem já está logado cria à vontade; quem não está
// passa pelo teto de cadastros por dia (lib/cadastro.ts), que segura alguém
// abrindo perfis em série no banco do dono.
export const POST = route(async (req) => {
  let logado = false;
  try {
    await currentProfileId(req);
    logado = true;
  } catch {
    // sem sessão: é um cadastro novo, e passa pelo teto abaixo
  }
  if (!logado) {
    const lotado = await barrarSeLotado();
    if (lotado) return lotado;
  }

  const body = await readJson(req);
  const name = str(body, 'name')!;
  const password = str(body, 'password')!;
  const problema = validarSenha(password, name);
  if (problema) throw new BadRequest(problema);

  const db = getDb();

  // Checagem explícita: o driver do Neon não expõe o código da constraint
  // (vinha como "Failed query: ..."), então ler a mensagem virava 500 em vez
  // de um 400 legível.
  const [existente] = await db.select({ id: profiles.id }).from(profiles).where(eq(profiles.name, name));
  if (existente) throw new BadRequest(`já existe um perfil chamado "${name}"`);

  const passwordHash = await hashPassword(password);
  const [created] = await db
    .insert(profiles)
    .values({ name, passwordHash })
    .returning({ id: profiles.id, name: profiles.name });

  return NextResponse.json(created, { status: 201 });
});

import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { profiles } from '@/db/schema';
import { route } from '@/lib/http';

/**
 * GET /api/auth/existe -> { existe: boolean }
 *
 * A tela de login precisa saber uma coisa só antes de alguém entrar: já há
 * algum perfil, ou é o primeiro acesso? Isso decide entre "Entre" e "Crie seu
 * perfil".
 *
 * Existe pra que `GET /api/profiles` possa exigir sessão. Antes a tela de login
 * buscava a lista inteira, então qualquer um com a chave do aplicativo — que
 * viaja dentro do APK — recebia os NOMES de todos os perfis. Um booleano
 * responde a mesma pergunta sem entregar quem são.
 */
export const GET = route(async () => {
  const [{ total }] = await getDb()
    .select({ total: sql<number>`count(*)::int` })
    .from(profiles);

  return NextResponse.json({ existe: total > 0 });
});

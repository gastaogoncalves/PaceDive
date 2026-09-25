import { NextResponse } from 'next/server';
import { gt, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { profiles } from '@/db/schema';

// O cadastro é aberto: pelo site, qualquer pessoa cria um perfil (com senha
// ou com Google) — foi pedido do dono, pra quem usa iPhone. Os dados de cada
// perfil são isolados, então um perfil novo não vê nada dos outros.
//
// O risco que sobra é alguém criando perfis em série no banco do dono. Este
// teto, somando todo mundo, segura isso sem atrapalhar o uso de verdade.

/** Cadastros novos em 24 h, somando todo mundo. */
export const CADASTROS_POR_DIA = 3;

/** `null` = pode cadastrar; senão, a resposta 429 pronta. */
export async function barrarSeLotado(): Promise<NextResponse | null> {
  const umDiaAtras = new Date(Date.now() - 24 * 3600 * 1000);
  const [{ recentes }] = await getDb()
    .select({ recentes: sql<number>`count(*)::int` })
    .from(profiles)
    .where(gt(profiles.createdAt, umDiaAtras));
  if (recentes < CADASTROS_POR_DIA) return null;
  return NextResponse.json(
    { error: 'muitos cadastros novos hoje — tente de novo amanhã' },
    { status: 429 },
  );
}

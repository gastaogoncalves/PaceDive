import { NextResponse } from 'next/server';
import { eq, lt, or } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { watchCodes } from '@/db/schema';
import { route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { hashToken } from '@/lib/password';
import { CODIGO_MINUTOS, novoCodigo } from '@/lib/relogio';

// POST /api/relogio/codigo — o CELULAR (já logado) pede um código de 6
// dígitos pra digitar no relógio. Vale 5 minutos e uma vez só. Pedir outro
// invalida o anterior. A sessão do relógio não alcança esta rota.
export const POST = route(async (req) => {
  const profileId = await currentProfileId(req);
  const db = getDb();

  const sorteio = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
  const codigo = novoCodigo(sorteio);
  const expiraEm = new Date(Date.now() + CODIGO_MINUTOS * 60_000);

  await db.delete(watchCodes).where(or(eq(watchCodes.profileId, profileId), lt(watchCodes.expiresAt, new Date())));
  await db.insert(watchCodes).values({ codeHash: await hashToken(codigo), profileId, expiresAt: expiraEm });

  return NextResponse.json({ codigo, expiraEm: expiraEm.toISOString() });
});

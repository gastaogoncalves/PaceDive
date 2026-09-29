import { NextResponse } from 'next/server';
import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { timings } from '@/db/schema';
import { BadRequest, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { faltaColuna } from '@/lib/medicao';

// GET /api/timings/trajetos?ids=1,2,3 — o caminho gravado de cada medição
// (fica fora da lista normal: é pesado e só o mapa da rota usa).
// Sem a coluna no banco, responde lista vazia (o mapa só não aparece).
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const ids = (new URL(req.url).searchParams.get('ids') ?? '')
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 200);
  if (!ids.length) throw new BadRequest('ids faltando');
  try {
    const lista = await getDb()
      .select({ id: timings.id, path: timings.path })
      .from(timings)
      .where(and(eq(timings.profileId, profileId), inArray(timings.id, ids), isNotNull(timings.path)));
    return NextResponse.json(lista);
  } catch (e) {
    if (!faltaColuna(e)) throw e;
    return NextResponse.json([]);
  }
});

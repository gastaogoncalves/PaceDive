import { NextResponse } from 'next/server';
import { and, desc, gte, inArray } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { friendShares, workoutLogs } from '@/db/schema';
import { route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { hojeNoBrasil, outroLado, somarDias } from '@/lib/amigos';
import { amizadesDe, nomesDe } from '@/lib/amigosDb';

// GET /api/amigos/feed — treinos dos últimos 30 dias dos amigos que
// compartilham treinos. Quem não ligou "treinos" não aparece.
export const GET = route(async (req) => {
  const eu = await currentProfileId(req);
  const db = getDb();
  const amigos = (await amizadesDe(db, eu)).filter((a) => a.status === 'aceita').map((a) => outroLado(a, eu));
  if (amigos.length === 0) return NextResponse.json([]);

  const abertos = (
    await db
      .select({ profileId: friendShares.profileId, treinos: friendShares.treinos })
      .from(friendShares)
      .where(inArray(friendShares.profileId, amigos))
  )
    .filter((c) => c.treinos)
    .map((c) => c.profileId);
  if (abertos.length === 0) return NextResponse.json([]);

  const [logs, nomes] = await Promise.all([
    db
      .select({ id: workoutLogs.id, profileId: workoutLogs.profileId, day: workoutLogs.day, date: workoutLogs.date })
      .from(workoutLogs)
      .where(and(inArray(workoutLogs.profileId, abertos), gte(workoutLogs.date, somarDias(hojeNoBrasil(), -30))))
      .orderBy(desc(workoutLogs.date), desc(workoutLogs.id))
      .limit(50),
    nomesDe(db, abertos),
  ]);
  return NextResponse.json(logs.map((l) => ({ ...l, nome: nomes.get(l.profileId) ?? '—' })));
});

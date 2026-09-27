import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { friendShares } from '@/db/schema';
import { bool, readJson, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { compartilhoDe } from '@/lib/amigosDb';

// PUT /api/amigos/compartilho — body: { treinos?, conquistas?, treinoCopiavel? }
// O que os SEUS amigos podem ver de você. Vale pra todos os amigos.
export const PUT = route(async (req) => {
  const eu = await currentProfileId(req);
  const body = await readJson(req);
  const db = getDb();
  const atual = await compartilhoDe(db, eu);
  const novo = {
    treinos: bool(body, 'treinos') ?? atual.treinos,
    conquistas: bool(body, 'conquistas') ?? atual.conquistas,
    treinoCopiavel: bool(body, 'treinoCopiavel') ?? atual.treinoCopiavel,
  };
  await db
    .insert(friendShares)
    .values({ profileId: eu, ...novo })
    .onConflictDoUpdate({ target: friendShares.profileId, set: { ...novo, updatedAt: new Date() } });
  return NextResponse.json(novo);
});

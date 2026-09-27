import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { watchSessions } from '@/db/schema';
import { route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

// GET /api/relogio — os relógios conectados a este perfil (quando parearam).
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const rows = await getDb()
    .select({ desde: watchSessions.createdAt })
    .from(watchSessions)
    .where(eq(watchSessions.profileId, profileId))
    .orderBy(desc(watchSessions.createdAt));
  return NextResponse.json(rows);
});

// DELETE /api/relogio — desconecta TODOS os relógios deste perfil (pelo celular).
export const DELETE = route(async (req) => {
  const profileId = await currentProfileId(req);
  await getDb().delete(watchSessions).where(eq(watchSessions.profileId, profileId));
  return NextResponse.json({ ok: true });
});

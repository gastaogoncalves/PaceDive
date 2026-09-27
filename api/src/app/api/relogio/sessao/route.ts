import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { watchSessions } from '@/db/schema';
import { route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { hashToken } from '@/lib/password';

// DELETE /api/relogio/sessao — o próprio relógio se desconecta ("Sair" nele).
export const DELETE = route(async (req) => {
  await currentProfileId(req);
  const token = req.headers.get('x-profile-token') ?? '';
  await getDb().delete(watchSessions).where(eq(watchSessions.tokenHash, await hashToken(token)));
  return NextResponse.json({ ok: true });
});

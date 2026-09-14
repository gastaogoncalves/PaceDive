import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { profileSessions } from '@/db/schema';
import { route } from '@/lib/http';
import { hashToken } from '@/lib/password';

// POST /api/auth/logout — invalida o token enviado no header.
export const POST = route(async (req) => {
  const token = req.headers.get('x-profile-token');
  if (token) {
    await getDb().delete(profileSessions).where(eq(profileSessions.tokenHash, await hashToken(token)));
  }
  return NextResponse.json({ ok: true });
});

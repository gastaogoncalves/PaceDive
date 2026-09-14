import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { profiles, profileSessions } from '@/db/schema';
import { readJson, route, str } from '@/lib/http';
import { hashToken, newSessionToken, verifyPassword } from '@/lib/password';
import { expiraEm } from '@/lib/profile';

// POST /api/auth/login — body: { name, password } -> { token, profile }
export const POST = route(async (req) => {
  const body = await readJson(req);
  const name = str(body, 'name')!;
  const password = str(body, 'password')!;

  const db = getDb();
  const [perfil] = await db.select().from(profiles).where(eq(profiles.name, name));

  // Mesma resposta pra perfil inexistente e senha errada: não entrega quais
  // perfis existem. E verifica a senha mesmo sem perfil, pra o tempo de
  // resposta não denunciar a diferença.
  const hashAlvo = perfil?.passwordHash ?? 'pbkdf2$210000$AAAAAAAAAAAAAAAAAAAAAA==$AAAA';
  const ok = await verifyPassword(password, hashAlvo);

  if (!perfil || !ok) {
    return NextResponse.json({ error: 'perfil ou senha inválidos' }, { status: 401 });
  }

  const token = newSessionToken();
  await db.insert(profileSessions).values({
    tokenHash: await hashToken(token),
    profileId: perfil.id,
    expiresAt: expiraEm(),
  });

  return NextResponse.json({ token, profile: { id: perfil.id, name: perfil.name } });
});

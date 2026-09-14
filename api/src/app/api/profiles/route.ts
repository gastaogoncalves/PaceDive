import { NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { profiles } from '@/db/schema';
import { BadRequest, readJson, route, str } from '@/lib/http';
import { hashPassword } from '@/lib/password';

// GET /api/profiles — só id e nome. O hash da senha NUNCA sai daqui.
export const GET = route(async () => {
  const rows = await getDb()
    .select({ id: profiles.id, name: profiles.name })
    .from(profiles)
    .orderBy(asc(profiles.id));
  return NextResponse.json(rows);
});

// POST /api/profiles — body: { name, password }
export const POST = route(async (req) => {
  const body = await readJson(req);
  const name = str(body, 'name')!;
  const password = str(body, 'password')!;
  if (password.length < 4) throw new BadRequest('a senha precisa ter pelo menos 4 caracteres');

  const db = getDb();

  // Checagem explícita: o driver do Neon não expõe o código da constraint
  // (vinha como "Failed query: ..."), então ler a mensagem virava 500 em vez
  // de um 400 legível.
  const [existente] = await db.select({ id: profiles.id }).from(profiles).where(eq(profiles.name, name));
  if (existente) throw new BadRequest(`já existe um perfil chamado "${name}"`);

  const passwordHash = await hashPassword(password);
  const [created] = await db
    .insert(profiles)
    .values({ name, passwordHash })
    .returning({ id: profiles.id, name: profiles.name });

  return NextResponse.json(created, { status: 201 });
});

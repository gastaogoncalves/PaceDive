import { NextResponse } from 'next/server';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { wishes, wishOptions } from '@/db/schema';
import { readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

// GET /api/wishes — cada desejo já vem com suas opções aninhadas
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const db = getDb();

  const lista = await db
    .select()
    .from(wishes)
    .where(eq(wishes.profileId, profileId))
    .orderBy(asc(wishes.bought), desc(wishes.createdAt));

  if (lista.length === 0) return NextResponse.json([]);

  // uma query só pras opções, em vez de uma por desejo (N+1)
  const opcoes = await db
    .select()
    .from(wishOptions)
    .where(inArray(wishOptions.wishId, lista.map((w) => w.id)))
    .orderBy(asc(wishOptions.price));

  return NextResponse.json(
    lista.map((w) => ({ ...w, options: opcoes.filter((o) => o.wishId === w.id) })),
  );
});

// POST /api/wishes — body: { title, note? }
export const POST = route(async (req) => {
  const profileId = await currentProfileId(req);
  const body = await readJson(req);
  const [created] = await getDb()
    .insert(wishes)
    .values({ profileId, title: str(body, 'title')!, note: str(body, 'note', false) ?? null })
    .returning();
  return NextResponse.json({ ...created, options: [] }, { status: 201 });
});

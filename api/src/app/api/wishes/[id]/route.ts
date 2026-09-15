import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { wishes, wishOptions } from '@/db/schema';
import { amount, BadRequest, bool, numericId, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/wishes/:id — renomear ou marcar como comprado
export const PATCH = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const body = await readJson(req);

  const patch = {
    ...(body.title !== undefined ? { title: str(body, 'title')! } : {}),
    ...(body.note !== undefined ? { note: str(body, 'note', false) ?? null } : {}),
    ...(body.bought !== undefined ? { bought: bool(body, 'bought')! } : {}),
  };
  if (Object.keys(patch).length === 0) throw new BadRequest('nenhum campo pra atualizar');

  const [updated] = await getDb()
    .update(wishes).set(patch)
    .where(and(eq(wishes.id, id), eq(wishes.profileId, profileId)))
    .returning();
  if (!updated) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(updated);
});

// POST /api/wishes/:id — adiciona uma OPÇÃO ao desejo
export const POST = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const body = await readJson(req);

  const db = getDb();
  const [dono] = await db.select().from(wishes)
    .where(and(eq(wishes.id, id), eq(wishes.profileId, profileId)));
  if (!dono) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const [created] = await db.insert(wishOptions).values({
    wishId: id,
    url: str(body, 'url', false) ?? null,
    price: body.price === undefined || body.price === null ? null : amount(body, 'price')!.toFixed(2),
    description: str(body, 'description', false) ?? null,
  }).returning();

  return NextResponse.json(created, { status: 201 });
});

// DELETE /api/wishes/:id — remove o desejo e suas opções
export const DELETE = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const db = getDb();
  const [deleted] = await db.delete(wishes)
    .where(and(eq(wishes.id, id), eq(wishes.profileId, profileId)))
    .returning();
  if (!deleted) return NextResponse.json({ error: 'not found' }, { status: 404 });
  await db.delete(wishOptions).where(eq(wishOptions.wishId, id));
  return NextResponse.json({ ok: true });
});

import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { shoppingItems } from '@/db/schema';
import { amount, BadRequest, bool, numericId, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const body = await readJson(req);

  const patch = {
    ...(body.name !== undefined ? { name: str(body, 'name')! } : {}),
    ...(body.qty !== undefined ? { qty: amount(body, 'qty')!.toFixed(3) } : {}),
    ...(body.unit !== undefined ? { unit: str(body, 'unit')! } : {}),
    ...(body.checked !== undefined ? { checked: bool(body, 'checked')! } : {}),
    ...(body.price !== undefined
      ? { price: body.price === null ? null : amount(body, 'price')!.toFixed(2) }
      : {}),
    ...(body.brand !== undefined ? { brand: str(body, 'brand', false) ?? null } : {}),
  };
  if (Object.keys(patch).length === 0) throw new BadRequest('nenhum campo pra atualizar');

  const [updated] = await getDb()
    .update(shoppingItems)
    .set(patch)
    .where(and(eq(shoppingItems.id, id), eq(shoppingItems.profileId, profileId)))
    .returning();
  if (!updated) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(updated);
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const [deleted] = await getDb()
    .delete(shoppingItems)
    .where(and(eq(shoppingItems.id, id), eq(shoppingItems.profileId, profileId)))
    .returning();
  if (!deleted) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
});

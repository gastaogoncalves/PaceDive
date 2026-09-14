import { NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { shoppingItems } from '@/db/schema';
import { amount, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const rows = await getDb()
    .select()
    .from(shoppingItems)
    .where(eq(shoppingItems.profileId, profileId))
    .orderBy(asc(shoppingItems.checked), asc(shoppingItems.id));
  return NextResponse.json(rows);
});

// POST /api/shopping — body: { name, qty?, unit?, price?, brand? }
export const POST = route(async (req) => {
  const profileId = await currentProfileId(req);
  const body = await readJson(req);

  const values = {
    profileId,
    name: str(body, 'name')!,
    qty: body.qty === undefined ? '1' : amount(body, 'qty')!.toFixed(3),
    unit: str(body, 'unit', false) ?? 'un',
    price: body.price === undefined || body.price === null ? null : amount(body, 'price')!.toFixed(2),
    brand: str(body, 'brand', false) ?? null,
  };

  const [created] = await getDb().insert(shoppingItems).values(values).returning();
  return NextResponse.json(created, { status: 201 });
});

import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { incomes } from '@/db/schema';
import { amount, BadRequest, numericId, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const body = await readJson(req);

  const patch = {
    ...(body.desc !== undefined ? { desc: str(body, 'desc')! } : {}),
    ...(body.amount !== undefined ? { amount: amount(body, 'amount')!.toFixed(2) } : {}),
    ...(body.date !== undefined ? { date: str(body, 'date')! } : {}),
    ...(body.recurring !== undefined ? { recurring: body.recurring === true } : {}),
  };
  if (Object.keys(patch).length === 0) throw new BadRequest('nenhum campo pra atualizar');

  const [updated] = await getDb()
    .update(incomes)
    .set(patch)
    .where(and(eq(incomes.id, id), eq(incomes.profileId, profileId)))
    .returning();

  if (!updated) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(updated);
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const [deleted] = await getDb()
    .delete(incomes)
    .where(and(eq(incomes.id, id), eq(incomes.profileId, profileId)))
    .returning();
  if (!deleted) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
});

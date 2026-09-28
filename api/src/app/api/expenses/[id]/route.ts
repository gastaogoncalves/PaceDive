import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { expenses } from '@/db/schema';
import {
  amount,
  BadRequest,
  EXPENSE_TYPES,
  isoDate,
  numericId,
  oneOf,
  readJson,
  route,
  str,
} from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/expenses/:id
export const PATCH = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const body = await readJson(req);

  const patch = {
    ...(body.desc !== undefined ? { desc: str(body, 'desc')! } : {}),
    ...(body.amount !== undefined ? { amount: amount(body, 'amount')!.toFixed(2) } : {}),
    ...(body.type !== undefined ? { type: oneOf(body, 'type', EXPENSE_TYPES)! } : {}),
    // Corrigir a data: gasto lançado no dia errado, ou retroativo.
    ...(body.date !== undefined ? { date: isoDate(body, 'date')! } : {}),
    ...(body.category !== undefined ? { category: str(body, 'category', false) ?? null } : {}),
  };
  if (Object.keys(patch).length === 0) throw new BadRequest('nenhum campo pra atualizar');

  const [updated] = await getDb()
    .update(expenses)
    .set(patch)
    .where(and(eq(expenses.id, id), eq(expenses.profileId, profileId)))
    .returning();
  if (!updated) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(updated);
});

// DELETE /api/expenses/:id
export const DELETE = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const [deleted] = await getDb()
    .delete(expenses)
    .where(and(eq(expenses.id, id), eq(expenses.profileId, profileId)))
    .returning();
  if (!deleted) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
});

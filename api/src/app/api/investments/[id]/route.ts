import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { investments } from '@/db/schema';
import { amount, BadRequest, numericId, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const body = await readJson(req);

  const patch = {
    ...(body.institution !== undefined ? { institution: str(body, 'institution')! } : {}),
    ...(body.product !== undefined ? { product: str(body, 'product')! } : {}),
    ...(body.rate !== undefined ? { rate: str(body, 'rate', false) ?? null } : {}),
    ...(body.appliedAt !== undefined ? { appliedAt: str(body, 'appliedAt')! } : {}),
    ...(body.amount !== undefined ? { amount: amount(body, 'amount')!.toFixed(2) } : {}),
  };
  if (Object.keys(patch).length === 0) throw new BadRequest('nenhum campo pra atualizar');

  const [updated] = await getDb()
    .update(investments)
    .set({ ...patch, updatedAt: new Date() })
    .where(and(eq(investments.id, id), eq(investments.profileId, profileId)))
    .returning();

  if (!updated) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(updated);
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const [deleted] = await getDb()
    .delete(investments)
    .where(and(eq(investments.id, id), eq(investments.profileId, profileId)))
    .returning();
  if (!deleted) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
});

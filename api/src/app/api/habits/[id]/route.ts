import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { habits } from '@/db/schema';
import { BadRequest, readJson, route, str, weekDays } from '@/lib/http';

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/habits/:id — body: { name?, days?: boolean[7] }
export const PATCH = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const body = await readJson(req);

  const patch = {
    ...(body.name !== undefined ? { name: str(body, 'name')! } : {}),
    ...(body.days !== undefined ? { days: weekDays(body, 'days')! } : {}),
  };
  if (Object.keys(patch).length === 0) throw new BadRequest('nenhum campo pra atualizar');

  const [updated] = await getDb().update(habits).set(patch).where(eq(habits.id, id)).returning();
  if (!updated) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(updated);
});

// DELETE /api/habits/:id
export const DELETE = route<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  const [deleted] = await getDb().delete(habits).where(eq(habits.id, id)).returning();
  if (!deleted) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
});

import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { tasks } from '@/db/schema';
import {
  BadRequest,
  bool,
  isoDate,
  numericId,
  oneOf,
  readJson,
  route,
  str,
  TASK_CATEGORIES,
} from '@/lib/http';

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/tasks/:id — atualiza só os campos enviados (ex.: { done: true })
export const PATCH = route<Ctx>(async (req, { params }) => {
  const id = numericId((await params).id);
  const body = await readJson(req);

  const patch = {
    ...(body.title !== undefined ? { title: str(body, 'title')! } : {}),
    ...(body.category !== undefined ? { category: oneOf(body, 'category', TASK_CATEGORIES)! } : {}),
    ...(body.dueDate !== undefined ? { dueDate: isoDate(body, 'dueDate', false) ?? null } : {}),
    ...(body.done !== undefined ? { done: bool(body, 'done')! } : {}),
  };
  if (Object.keys(patch).length === 0) throw new BadRequest('nenhum campo pra atualizar');

  const [updated] = await getDb().update(tasks).set(patch).where(eq(tasks.id, id)).returning();
  if (!updated) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(updated);
});

// DELETE /api/tasks/:id
export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = numericId((await params).id);
  const [deleted] = await getDb().delete(tasks).where(eq(tasks.id, id)).returning();
  if (!deleted) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
});

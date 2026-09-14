import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { notes } from '@/db/schema';
import {
  BadRequest,
  numericId,
  oneOf,
  readJson,
  route,
  str,
  TASK_CATEGORIES,
} from '@/lib/http';

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/notes/:id — sempre carimba updatedAt, que é o que ordena a lista
export const PATCH = route<Ctx>(async (req, { params }) => {
  const id = numericId((await params).id);
  const body = await readJson(req);

  const patch = {
    ...(body.title !== undefined ? { title: str(body, 'title')! } : {}),
    ...(body.category !== undefined ? { category: oneOf(body, 'category', TASK_CATEGORIES)! } : {}),
    ...(body.content !== undefined ? { content: String(body.content ?? '') } : {}),
  };
  if (Object.keys(patch).length === 0) throw new BadRequest('nenhum campo pra atualizar');

  const [updated] = await getDb()
    .update(notes)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(notes.id, id))
    .returning();

  if (!updated) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(updated);
});

// DELETE /api/notes/:id
export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = numericId((await params).id);
  const [deleted] = await getDb().delete(notes).where(eq(notes.id, id)).returning();
  if (!deleted) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
});

import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { events } from '@/db/schema';
import {
  BadRequest,
  EVENT_REPEATS,
  EVENT_TYPES,
  isoDate,
  numericId,
  oneOf,
  readJson,
  route,
  str,
} from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/events/:id
export const PATCH = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const body = await readJson(req);

  const patch = {
    ...(body.title !== undefined ? { title: str(body, 'title')! } : {}),
    ...(body.type !== undefined ? { type: str(body, 'type')!.slice(0, 32) } : {}),
    ...(body.date !== undefined ? { date: isoDate(body, 'date')! } : {}),
    ...(body.time !== undefined ? { time: str(body, 'time', false) ?? null } : {}),
    ...(body.repeat !== undefined ? { repeat: oneOf(body, 'repeat', EVENT_REPEATS)! } : {}),
    ...(body.color !== undefined
      ? { color: /^#[0-9A-Fa-f]{6}$/.test(String(body.color)) ? String(body.color) : null }
      : {}),
  };
  if (Object.keys(patch).length === 0) throw new BadRequest('nenhum campo pra atualizar');

  const [updated] = await getDb()
    .update(events)
    .set(patch)
    .where(and(eq(events.id, id), eq(events.profileId, profileId)))
    .returning();
  if (!updated) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(updated);
});

// DELETE /api/events/:id
export const DELETE = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const [deleted] = await getDb()
    .delete(events)
    .where(and(eq(events.id, id), eq(events.profileId, profileId)))
    .returning();
  if (!deleted) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
});

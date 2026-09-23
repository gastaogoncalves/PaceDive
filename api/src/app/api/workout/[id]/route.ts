import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { workoutExercises } from '@/db/schema';
import { amount, BadRequest, numericId, oneOf, readJson, route, str, WORKOUT_DAYS } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/workout/:id — renomear, mudar séries/reps, reordenar, trocar de dia
export const PATCH = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const body = await readJson(req);

  const int = (field: string) => {
    const n = Number(body[field]);
    if (!Number.isInteger(n) || n < 0) throw new BadRequest(`${field} precisa ser inteiro >= 0`);
    return n;
  };

  const patch = {
    ...(body.day !== undefined ? { day: oneOf(body, 'day', WORKOUT_DAYS)! } : {}),
    ...(body.name !== undefined ? { name: str(body, 'name')! } : {}),
    ...(body.sets !== undefined ? { sets: int('sets') } : {}),
    ...(body.reps !== undefined ? { reps: str(body, 'reps')! } : {}),
    ...(body.position !== undefined ? { position: int('position') } : {}),
    ...(body.weight !== undefined
      ? { weight: body.weight === null ? null : amount(body, 'weight')!.toFixed(2) }
      : {}),
  };
  if (Object.keys(patch).length === 0) throw new BadRequest('nenhum campo pra atualizar');

  const [updated] = await getDb()
    .update(workoutExercises)
    .set(patch)
    .where(and(eq(workoutExercises.id, id), eq(workoutExercises.profileId, profileId)))
    .returning();

  if (!updated) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(updated);
});

// DELETE /api/workout/:id
export const DELETE = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const [deleted] = await getDb()
    .delete(workoutExercises)
    .where(and(eq(workoutExercises.id, id), eq(workoutExercises.profileId, profileId)))
    .returning();

  if (!deleted) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
});

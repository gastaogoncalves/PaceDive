import { NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { workoutExercises } from '@/db/schema';
import { amount, BadRequest, oneOf, readJson, route, str, WORKOUT_DAYS } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

// GET /api/workout — todos os exercícios do treino, na ordem de execução
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const rows = await getDb()
    .select()
    .from(workoutExercises)
    .where(eq(workoutExercises.profileId, profileId))
    .orderBy(asc(workoutExercises.day), asc(workoutExercises.position));
  return NextResponse.json(rows);
});

// POST /api/workout — body: { day, name, exerciseId?, gif?, sets?, reps?, position? }
export const POST = route(async (req) => {
  const body = await readJson(req);

  const intOr = (field: string, fallback: number) => {
    const v = body[field];
    if (v === undefined || v === null) return fallback;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0) throw new BadRequest(`${field} precisa ser inteiro >= 0`);
    return n;
  };

  const profileId = await currentProfileId(req);
  const values = {
    profileId,
    day: oneOf(body, 'day', WORKOUT_DAYS)!,
    name: str(body, 'name')!,
    exerciseId: str(body, 'exerciseId', false) ?? null,
    gif: str(body, 'gif', false) ?? null,
    sets: intOr('sets', 3),
    reps: str(body, 'reps', false) ?? '10-12',
    position: intOr('position', 0),
    weight: body.weight === undefined || body.weight === null
      ? null
      : amount(body, 'weight')!.toFixed(2),
  };

  const [created] = await getDb().insert(workoutExercises).values(values).returning();
  return NextResponse.json(created, { status: 201 });
});

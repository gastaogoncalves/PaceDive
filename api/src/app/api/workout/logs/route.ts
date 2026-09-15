import { NextResponse } from 'next/server';
import { and, desc, eq, gte } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { workoutLogs } from '@/db/schema';
import { isoDate, readJson, route, str, WORKOUT_DAYS } from '@/lib/http';
import { oneOf } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

// GET /api/workout/logs?desde=AAAA-MM-DD — treinos registrados
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const desde = new URL(req.url).searchParams.get('desde');

  const base = [eq(workoutLogs.profileId, profileId)];
  if (desde && /^\d{4}-\d{2}-\d{2}$/.test(desde)) base.push(gte(workoutLogs.date, desde));

  const rows = await getDb()
    .select()
    .from(workoutLogs)
    .where(and(...base))
    .orderBy(desc(workoutLogs.date));

  return NextResponse.json(rows);
});

// POST /api/workout/logs — body: { day, date?, note? }
export const POST = route(async (req) => {
  const profileId = await currentProfileId(req);
  const body = await readJson(req);

  const values = {
    profileId,
    day: oneOf(body, 'day', WORKOUT_DAYS)!,
    date: (isoDate(body, 'date', false) as string) ?? new Date().toISOString().slice(0, 10),
    note: str(body, 'note', false) ?? null,
  };

  const [created] = await getDb().insert(workoutLogs).values(values).returning();
  return NextResponse.json(created, { status: 201 });
});

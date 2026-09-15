import { NextResponse } from 'next/server';
import { asc } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { events } from '@/db/schema';
import { EVENT_REPEATS,
  EVENT_TYPES, isoDate, oneOf, readJson, route, str } from '@/lib/http';

// GET /api/events — em ordem cronológica (a tela mostra "a seguir" primeiro)
export const GET = route(async () => {
  const rows = await getDb().select().from(events).orderBy(asc(events.date), asc(events.time));
  return NextResponse.json(rows);
});

// POST /api/events — body: { title, type, date: 'AAAA-MM-DD', time?: string | null }
export const POST = route(async (req) => {
  const body = await readJson(req);
  const values = {
    title: str(body, 'title')!,
    type: oneOf(body, 'type', EVENT_TYPES)!,
    date: isoDate(body, 'date')!,
    time: str(body, 'time', false) ?? null,
    repeat: oneOf(body, 'repeat', EVENT_REPEATS, false) ?? 'nenhum',
  };

  const [created] = await getDb().insert(events).values(values).returning();

  return NextResponse.json(created, { status: 201 });
});

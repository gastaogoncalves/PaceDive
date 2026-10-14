import { NextResponse } from 'next/server';
import { and, eq, gte, lte } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { events, marcados } from '@/db/schema';
import { BadRequest, isoDate, readJson, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

// A rotina do dia (2.66.0): o que foi marcado como feito, por compromisso e dia.

// GET /api/marcados?de=AAAA-MM-DD&ate=AAAA-MM-DD → [{ eventId, date }]
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const q = Object.fromEntries(new URL(req.url).searchParams);
  const de = isoDate(q, 'de')!;
  const ate = isoDate(q, 'ate')!;
  const linhas = await getDb()
    .select({ eventId: marcados.eventId, date: marcados.date })
    .from(marcados)
    .where(and(eq(marcados.profileId, profileId), gte(marcados.date, de), lte(marcados.date, ate)));
  return NextResponse.json(linhas);
});

// POST /api/marcados — body: { eventId, date, feito: boolean }. Marca ou desmarca.
export const POST = route(async (req) => {
  const profileId = await currentProfileId(req);
  const body = await readJson(req);
  const eventId = Number(body.eventId);
  if (!Number.isInteger(eventId) || eventId <= 0) throw new BadRequest('eventId é obrigatório');
  const date = isoDate(body, 'date')!;
  if (typeof body.feito !== 'boolean') throw new BadRequest('feito é obrigatório');
  const db = getDb();
  // Só marca compromisso do próprio perfil.
  const [dono] = await db
    .select({ id: events.id })
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.profileId, profileId)));
  if (!dono) return NextResponse.json({ error: 'Compromisso não encontrado' }, { status: 404 });
  if (body.feito) {
    await db.insert(marcados).values({ profileId, eventId, date }).onConflictDoNothing();
  } else {
    await db
      .delete(marcados)
      .where(and(eq(marcados.profileId, profileId), eq(marcados.eventId, eventId), eq(marcados.date, date)));
  }
  return NextResponse.json({ eventId, date, feito: body.feito });
});

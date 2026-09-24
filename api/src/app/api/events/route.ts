import { NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { events } from '@/db/schema';
import { currentProfileId } from '@/lib/profile';
import { EVENT_REPEATS,
  EVENT_TYPES, isoDate, oneOf, readJson, route, str } from '@/lib/http';

// GET /api/events — em ordem cronológica (a tela mostra "a seguir" primeiro)
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const rows = await getDb()
    .select()
    .from(events)
    .where(eq(events.profileId, profileId))
    .orderBy(asc(events.date), asc(events.time));
  return NextResponse.json(rows);
});

/** Só hex de 6 dígitos. Qualquer outra coisa vira nulo em vez de ir pro CSS. */
function corValida(valor: string | null | undefined): string | null {
  if (!valor) return null;
  return /^#[0-9A-Fa-f]{6}$/.test(valor) ? valor : null;
}

// POST /api/events — body: { title, type, date: 'AAAA-MM-DD', time?: string | null }
export const POST = route(async (req) => {
  const body = await readJson(req);
  const profileId = await currentProfileId(req);
  const values = {
    profileId,
    title: str(body, 'title')!,
    // Texto livre, com teto de tamanho. Era uma lista fechada, e isso
    // impedia marcar qualquer coisa que não coubesse nas seis opções que
    // alguém escolheu um dia.
    type: str(body, 'type')!.slice(0, 32),
    date: isoDate(body, 'date')!,
    time: str(body, 'time', false) ?? null,
    repeat: oneOf(body, 'repeat', EVENT_REPEATS, false) ?? 'nenhum',
    color: corValida(str(body, 'color', false)),
  };

  const [created] = await getDb().insert(events).values(values).returning();

  return NextResponse.json(created, { status: 201 });
});

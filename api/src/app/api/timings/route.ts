import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { timings } from '@/db/schema';
import { BadRequest, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

// Dois dias: mais que isso é cronômetro esquecido rodando, não medição.
const MAXIMO_SEGUNDOS = 2 * 24 * 3600;

// GET /api/timings — as medições do contador, a mais recente primeiro
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const rows = await getDb()
    .select({
      id: timings.id,
      label: timings.label,
      startedAt: timings.startedAt,
      seconds: timings.seconds,
      millis: timings.millis,
    })
    .from(timings)
    .where(eq(timings.profileId, profileId))
    .orderBy(desc(timings.startedAt))
    .limit(500);
  return NextResponse.json(rows);
});

// POST /api/timings — body: { label, startedAt: ISO, seconds, millis? }
export const POST = route(async (req) => {
  const body = await readJson(req);
  const profileId = await currentProfileId(req);

  const label = str(body, 'label')!.trim().slice(0, 60);
  if (!label) throw new BadRequest('dê um nome pro que você mediu');

  const seconds = body.seconds;
  if (typeof seconds !== 'number' || !Number.isInteger(seconds) || seconds < 1 || seconds > MAXIMO_SEGUNDOS) {
    throw new BadRequest('duração inválida');
  }

  // Opcional: app antigo manda só segundos.
  const millis = body.millis;
  if (
    millis !== undefined &&
    (typeof millis !== 'number' || !Number.isInteger(millis) || millis < 1 || millis > MAXIMO_SEGUNDOS * 1000)
  ) {
    throw new BadRequest('duração inválida');
  }

  const startedAt = new Date(String(body.startedAt ?? ''));
  if (Number.isNaN(startedAt.getTime())) throw new BadRequest('início inválido');

  const [created] = await getDb()
    .insert(timings)
    .values({ profileId, label, startedAt, seconds, millis: millis ?? null })
    .returning({
      id: timings.id,
      label: timings.label,
      startedAt: timings.startedAt,
      seconds: timings.seconds,
      millis: timings.millis,
    });
  return NextResponse.json(created, { status: 201 });
});

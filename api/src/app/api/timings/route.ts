import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { timings } from '@/db/schema';
import { BadRequest, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { faltaColuna, lerMeio, lerTrajeto, lerTrechos, MAXIMO_MS } from '@/lib/medicao';

const BASICO = {
  id: timings.id,
  label: timings.label,
  startedAt: timings.startedAt,
  seconds: timings.seconds,
  millis: timings.millis,
};
const COMPLETO = { ...BASICO, mode: timings.mode, segments: timings.segments };

// GET /api/timings — as medições do contador, a mais recente primeiro.
//
// Sem as colunas novas (meio/trechos) no banco, devolve o básico em vez de
// quebrar o Contador inteiro até o SQL ser colado.
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const consulta = (campos: typeof BASICO | typeof COMPLETO) =>
    getDb().select(campos).from(timings).where(eq(timings.profileId, profileId)).orderBy(desc(timings.startedAt)).limit(500);
  try {
    return NextResponse.json(await consulta(COMPLETO));
  } catch (e) {
    if (!faltaColuna(e)) throw e;
    return NextResponse.json(await consulta(BASICO));
  }
});

// POST /api/timings — body: { label, startedAt: ISO, seconds, millis?, mode?, segments?, path? }
export const POST = route(async (req) => {
  const body = await readJson(req);
  const profileId = await currentProfileId(req);

  const label = str(body, 'label')!.trim().slice(0, 60);
  if (!label) throw new BadRequest('dê um nome pro que você mediu');

  const seconds = body.seconds;
  if (typeof seconds !== 'number' || !Number.isInteger(seconds) || seconds < 1 || seconds > MAXIMO_MS / 1000) {
    throw new BadRequest('duração inválida');
  }

  // Opcional: app antigo manda só segundos.
  const millis = body.millis;
  if (millis !== undefined && (typeof millis !== 'number' || !Number.isInteger(millis) || millis < 1 || millis > MAXIMO_MS)) {
    throw new BadRequest('duração inválida');
  }

  const startedAt = new Date(String(body.startedAt ?? ''));
  if (Number.isNaN(startedAt.getTime())) throw new BadRequest('início inválido');

  const mode = lerMeio(body.mode);
  const segments = lerTrechos(body.segments);
  const path = lerTrajeto(body.path);
  const basico = { profileId, label, startedAt, seconds, millis: (millis as number | undefined) ?? null };

  // Banco sem as colunas novas: salva o que couber (sem o trajeto; depois
  // sem meio/trechos) — o tempo nunca se perde por falta de SQL.
  const tentativas = [
    ...(path ? [() => getDb().insert(timings).values({ ...basico, mode, segments, path }).returning(COMPLETO)] : []),
    () => getDb().insert(timings).values({ ...basico, mode, segments }).returning(COMPLETO),
    () => getDb().insert(timings).values(basico).returning(BASICO),
  ];
  for (let i = 0; ; i++) {
    try {
      const [created] = await tentativas[i]();
      return NextResponse.json(created, { status: 201 });
    } catch (e) {
      if (!faltaColuna(e) || i === tentativas.length - 1) throw e;
    }
  }
});

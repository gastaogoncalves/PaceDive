import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { timings } from '@/db/schema';
import { BadRequest, numericId, readJson, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { lerMeio, lerTrechos, MAXIMO_MS } from '@/lib/medicao';

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/timings/:id — editar uma medição: { label?, millis?, mode?, segments? }.
// Com trechos, o tempo total passa a ser a soma deles.
export const PATCH = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const body = await readJson(req);

  const patch: Partial<typeof timings.$inferInsert> = {};
  if (body.label !== undefined) {
    const label = typeof body.label === 'string' ? body.label.trim().slice(0, 60) : '';
    if (!label) throw new BadRequest('dê um nome pro que você mediu');
    patch.label = label;
  }
  if (body.mode !== undefined) patch.mode = lerMeio(body.mode);
  if (body.segments !== undefined) {
    const trechos = lerTrechos(body.segments);
    patch.segments = trechos;
    if (trechos) {
      const total = trechos.reduce((s, t) => s + t.ms, 0);
      if (total < 1 || total > MAXIMO_MS) throw new BadRequest('duração inválida');
      patch.millis = total;
      patch.seconds = Math.max(1, Math.round(total / 1000));
    }
  }
  if (body.millis !== undefined && patch.millis === undefined) {
    const ms = body.millis;
    if (typeof ms !== 'number' || !Number.isInteger(ms) || ms < 1 || ms > MAXIMO_MS) throw new BadRequest('duração inválida');
    patch.millis = ms;
    patch.seconds = Math.max(1, Math.round(ms / 1000));
  }
  if (Object.keys(patch).length === 0) throw new BadRequest('nada pra mudar');

  // Devolve só as colunas antigas: assim editar nome/tempo funciona mesmo
  // antes de o banco ganhar as colunas de meio e trechos.
  const [feita] = await getDb()
    .update(timings)
    .set(patch)
    .where(and(eq(timings.id, id), eq(timings.profileId, profileId)))
    .returning({ id: timings.id, label: timings.label, startedAt: timings.startedAt, seconds: timings.seconds, millis: timings.millis });
  if (!feita) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({
    ...feita,
    ...(patch.mode !== undefined ? { mode: patch.mode } : {}),
    ...(patch.segments !== undefined ? { segments: patch.segments } : {}),
  });
});

// DELETE /api/timings/:id — o dono entra no WHERE: medição de outro perfil
// simplesmente não é encontrada.
export const DELETE = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const [apagada] = await getDb()
    .delete(timings)
    .where(and(eq(timings.id, id), eq(timings.profileId, profileId)))
    .returning({ id: timings.id });
  if (!apagada) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
});

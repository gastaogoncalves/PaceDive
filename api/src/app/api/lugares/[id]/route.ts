import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { places } from '@/db/schema';
import { BadRequest, numericId, readJson, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { lerLugar } from '@/lib/lugar';

type Ctx = { params: Promise<{ id: string }> };
const CAMPOS = { id: places.id, nome: places.name, lat: places.lat, lng: places.lng, raio: places.radius };

// PATCH /api/lugares/:id — mudar nome, posição ou raio.
export const PATCH = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const l = lerLugar(await readJson(req), false);
  const patch = {
    ...(l.nome !== undefined ? { name: l.nome } : {}),
    ...(l.lat !== undefined ? { lat: l.lat } : {}),
    ...(l.lng !== undefined ? { lng: l.lng } : {}),
    ...(l.raio !== undefined ? { radius: l.raio } : {}),
  };
  if (!Object.keys(patch).length) throw new BadRequest('nada pra mudar');
  const [feito] = await getDb()
    .update(places)
    .set(patch)
    .where(and(eq(places.id, id), eq(places.profileId, profileId)))
    .returning(CAMPOS);
  if (!feito) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(feito);
});

// DELETE /api/lugares/:id
export const DELETE = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const [apagado] = await getDb()
    .delete(places)
    .where(and(eq(places.id, id), eq(places.profileId, profileId)))
    .returning({ id: places.id });
  if (!apagado) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
});

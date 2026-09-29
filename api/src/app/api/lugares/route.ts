import { NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { places } from '@/db/schema';
import { readJson, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { lerLugar } from '@/lib/lugar';

const CAMPOS = { id: places.id, nome: places.name, lat: places.lat, lng: places.lng, raio: places.radius };

// GET /api/lugares — os lugares do Contador (Casa, Faculdade…).
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const lista = await getDb().select(CAMPOS).from(places).where(eq(places.profileId, profileId)).orderBy(asc(places.id));
  return NextResponse.json(lista);
});

// POST /api/lugares — body: { nome, lat, lng, raio? }
export const POST = route(async (req) => {
  const profileId = await currentProfileId(req);
  const l = lerLugar(await readJson(req), true);
  const [criado] = await getDb()
    .insert(places)
    .values({ profileId, name: l.nome!, lat: l.lat!, lng: l.lng!, radius: l.raio ?? 150 })
    .returning(CAMPOS);
  return NextResponse.json(criado, { status: 201 });
});

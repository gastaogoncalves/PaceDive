import { NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { places } from '@/db/schema';
import { readJson, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { lerLugar } from '@/lib/lugar';
import { faltaColuna } from '@/lib/medicao';

const BASICO = { id: places.id, nome: places.name, lat: places.lat, lng: places.lng, raio: places.radius };
const CAMPOS = { ...BASICO, endereco: places.address, setor: places.category };

// Sem as colunas de endereço/setor no banco (SQL ainda não colado), tudo
// funciona sem elas.

// GET /api/lugares — os lugares do Contador (Casa, Faculdade…).
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const consulta = (campos: typeof BASICO | typeof CAMPOS) =>
    getDb().select(campos).from(places).where(eq(places.profileId, profileId)).orderBy(asc(places.id));
  try {
    return NextResponse.json(await consulta(CAMPOS));
  } catch (e) {
    if (!faltaColuna(e)) throw e;
    return NextResponse.json(await consulta(BASICO));
  }
});

// POST /api/lugares — body: { nome, lat, lng, raio?, endereco?, setor? }
export const POST = route(async (req) => {
  const profileId = await currentProfileId(req);
  const l = lerLugar(await readJson(req), true);
  const valores = { profileId, name: l.nome!, lat: l.lat!, lng: l.lng!, radius: l.raio ?? 150 };
  try {
    const [criado] = await getDb().insert(places).values({ ...valores, address: l.endereco ?? null, category: l.setor ?? null }).returning(CAMPOS);
    return NextResponse.json(criado, { status: 201 });
  } catch (e) {
    if (!faltaColuna(e)) throw e;
    const [criado] = await getDb().insert(places).values(valores).returning(BASICO);
    return NextResponse.json(criado, { status: 201 });
  }
});

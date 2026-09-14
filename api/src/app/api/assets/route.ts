import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { assets } from '@/db/schema';
import { amount, BadRequest, oneOf, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

export const ASSET_KINDS = ['imovel', 'veiculo', 'outro'] as const;

/** details é livre, mas só aceita string->string: nada de objeto aninhado. */
function lerDetalhes(body: Record<string, unknown>): Record<string, string> {
  const d = body.details;
  if (d === undefined || d === null) return {};
  if (typeof d !== 'object' || Array.isArray(d)) throw new BadRequest('details precisa ser um objeto');
  const saida: Record<string, string> = {};
  for (const [k, v] of Object.entries(d as Record<string, unknown>)) {
    if (v === null || v === undefined || v === '') continue;
    if (typeof v !== 'string' && typeof v !== 'number') {
      throw new BadRequest(`details.${k} precisa ser texto ou número`);
    }
    saida[k] = String(v);
  }
  return saida;
}

// GET /api/assets — bens do perfil, maior primeiro
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const rows = await getDb()
    .select()
    .from(assets)
    .where(eq(assets.profileId, profileId))
    .orderBy(desc(assets.value));
  return NextResponse.json(rows);
});

// POST /api/assets — body: { kind, name, value, debt?, details? }
export const POST = route(async (req) => {
  const profileId = await currentProfileId(req);
  const body = await readJson(req);

  const values = {
    profileId,
    kind: oneOf(body, 'kind', ASSET_KINDS)!,
    name: str(body, 'name')!,
    value: amount(body, 'value')!.toFixed(2),
    debt: body.debt === undefined || body.debt === null ? null : amount(body, 'debt')!.toFixed(2),
    details: lerDetalhes(body),
  };

  const [created] = await getDb().insert(assets).values(values).returning();
  return NextResponse.json(created, { status: 201 });
});

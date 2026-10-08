import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { vales } from '@/db/schema';
import { amount, BadRequest, numericId, oneOf, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { BENEFICIOS, TIPOS_DE_VALE } from '@/lib/vale';

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const body = await readJson(req);
  const patch = {
    ...(body.beneficio !== undefined ? { beneficio: oneOf(body, 'beneficio', BENEFICIOS)! } : {}),
    ...(body.tipo !== undefined ? { tipo: oneOf(body, 'tipo', TIPOS_DE_VALE)! } : {}),
    ...(body.desc !== undefined ? { desc: str(body, 'desc')! } : {}),
    ...(body.amount !== undefined ? { amount: amount(body, 'amount')!.toFixed(2) } : {}),
    ...(body.date !== undefined ? { date: str(body, 'date')! } : {}),
  };
  if (Object.keys(patch).length === 0) throw new BadRequest('nenhum campo pra atualizar');
  const [atualizado] = await getDb()
    .update(vales)
    .set(patch)
    .where(and(eq(vales.id, id), eq(vales.profileId, profileId)))
    .returning();
  if (!atualizado) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(atualizado);
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const [apagado] = await getDb()
    .delete(vales)
    .where(and(eq(vales.id, id), eq(vales.profileId, profileId)))
    .returning();
  if (!apagado) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
});

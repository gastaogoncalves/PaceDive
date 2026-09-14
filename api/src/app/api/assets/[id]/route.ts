import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { assets } from '@/db/schema';
import { amount, BadRequest, numericId, oneOf, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { ASSET_KINDS } from '../route';

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const body = await readJson(req);

  const patch: Record<string, unknown> = {
    ...(body.kind !== undefined ? { kind: oneOf(body, 'kind', ASSET_KINDS)! } : {}),
    ...(body.name !== undefined ? { name: str(body, 'name')! } : {}),
    ...(body.value !== undefined ? { value: amount(body, 'value')!.toFixed(2) } : {}),
    ...(body.debt !== undefined
      ? { debt: body.debt === null ? null : amount(body, 'debt')!.toFixed(2) }
      : {}),
  };
  if (body.details !== undefined) {
    if (typeof body.details !== 'object' || body.details === null || Array.isArray(body.details)) {
      throw new BadRequest('details precisa ser um objeto');
    }
    patch.details = body.details;
  }
  if (Object.keys(patch).length === 0) throw new BadRequest('nenhum campo pra atualizar');

  const [updated] = await getDb()
    .update(assets)
    .set({ ...patch, updatedAt: new Date() })
    .where(and(eq(assets.id, id), eq(assets.profileId, profileId)))
    .returning();

  if (!updated) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(updated);
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const [deleted] = await getDb()
    .delete(assets)
    .where(and(eq(assets.id, id), eq(assets.profileId, profileId)))
    .returning();
  if (!deleted) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
});

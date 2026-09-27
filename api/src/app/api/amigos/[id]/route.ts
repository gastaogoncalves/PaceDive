import { NextResponse } from 'next/server';
import { and, eq, or } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { friendships } from '@/db/schema';
import { BadRequest, numericId, readJson, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { podeAceitar } from '@/lib/amigos';

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/amigos/:id — body: { acao: 'aceitar' } (só o convidado aceita)
export const PATCH = route<Ctx>(async (req, { params }) => {
  const eu = await currentProfileId(req);
  const id = numericId((await params).id);
  if ((await readJson(req)).acao !== 'aceitar') throw new BadRequest('ação inválida');
  const db = getDb();
  const [a] = await db.select().from(friendships).where(eq(friendships.id, id));
  if (!a || !podeAceitar(a, eu)) return NextResponse.json({ error: 'pedido não encontrado' }, { status: 404 });
  await db.update(friendships).set({ status: 'aceita' }).where(eq(friendships.id, id));
  return NextResponse.json({ ok: true });
});

// DELETE /api/amigos/:id — recusar, cancelar ou desfazer (qualquer um dos dois).
export const DELETE = route<Ctx>(async (req, { params }) => {
  const eu = await currentProfileId(req);
  const id = numericId((await params).id);
  await getDb()
    .delete(friendships)
    .where(and(eq(friendships.id, id), or(eq(friendships.fromId, eu), eq(friendships.toId, eu))));
  return NextResponse.json({ ok: true });
});

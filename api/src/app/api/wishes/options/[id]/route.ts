import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { wishOptions, wishes } from '@/db/schema';
import { numericId, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

type Ctx = { params: Promise<{ id: string }> };

/**
 * DELETE /api/wishes/options/:id
 *
 * A opção não tem dono próprio — quem tem é o desejo a que ela pertence. Sem
 * subir até o pai, esta rota apagava a opção de qualquer perfil por id, que é
 * o tipo de brecha que não aparece na tela: você nunca vê o id de outro perfil,
 * mas ele é um número pequeno e sequencial, e adivinhar é trivial.
 *
 * O dono entra na consulta, não numa checagem depois: opção de outro perfil
 * simplesmente não é encontrada.
 */
export const DELETE = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const db = getDb();

  const [alvo] = await db
    .select({ id: wishOptions.id })
    .from(wishOptions)
    .innerJoin(wishes, eq(wishOptions.wishId, wishes.id))
    .where(and(eq(wishOptions.id, id), eq(wishes.profileId, profileId)));

  if (!alvo) return NextResponse.json({ error: 'not found' }, { status: 404 });

  await db.delete(wishOptions).where(eq(wishOptions.id, id));
  return NextResponse.json({ ok: true });
});

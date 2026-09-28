import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { bankNotifications } from '@/db/schema';
import { numericId, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

type Ctx = { params: Promise<{ id: string }> };

// DELETE /api/banco/notificacoes/:id — tira uma "não consegui ler" da lista.
// A linha fica (como `descartada`): se o celular reenviar a mesma
// notificação, ela continua reconhecida como repetida e não volta.
export const DELETE = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const [feita] = await getDb()
    .update(bankNotifications)
    .set({ status: 'descartada' })
    .where(and(eq(bankNotifications.id, id), eq(bankNotifications.profileId, profileId)))
    .returning({ id: bankNotifications.id });
  if (!feita) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
});

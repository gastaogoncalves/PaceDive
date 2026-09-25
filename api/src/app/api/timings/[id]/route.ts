import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { timings } from '@/db/schema';
import { numericId, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

type Ctx = { params: Promise<{ id: string }> };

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

import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { wishOptions } from '@/db/schema';
import { numericId, route } from '@/lib/http';

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = numericId((await params).id);
  const [deleted] = await getDb().delete(wishOptions).where(eq(wishOptions.id, id)).returning();
  if (!deleted) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
});

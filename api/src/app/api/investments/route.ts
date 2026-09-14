import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { investments } from '@/db/schema';
import { amount, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

// GET /api/investments — posições do perfil, maior primeiro
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const rows = await getDb()
    .select()
    .from(investments)
    .where(eq(investments.profileId, profileId))
    .orderBy(desc(investments.amount));
  return NextResponse.json(rows);
});

// POST /api/investments — body: { institution, product, rate?, amount }
export const POST = route(async (req) => {
  const profileId = await currentProfileId(req);
  const body = await readJson(req);

  const values = {
    profileId,
    institution: str(body, 'institution')!,
    product: str(body, 'product')!,
    rate: str(body, 'rate', false) ?? null,
    amount: amount(body, 'amount')!.toFixed(2),
  };

  const [created] = await getDb().insert(investments).values(values).returning();
  return NextResponse.json(created, { status: 201 });
});

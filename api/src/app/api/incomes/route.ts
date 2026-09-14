import { NextResponse } from 'next/server';
import { and, desc, eq, gte, lte } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { incomes } from '@/db/schema';
import { amount, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { faixaDoMes, mesDaQuery } from '@/lib/mes';

// GET /api/incomes?mes=AAAA-MM — entradas do mês (padrão: mês corrente)
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const { inicio, fim } = faixaDoMes(mesDaQuery(req));

  const rows = await getDb()
    .select()
    .from(incomes)
    .where(and(eq(incomes.profileId, profileId), gte(incomes.date, inicio), lte(incomes.date, fim)))
    .orderBy(desc(incomes.date));

  return NextResponse.json(rows);
});

// POST /api/incomes — body: { desc, amount, date?, recurring? }
export const POST = route(async (req) => {
  const profileId = await currentProfileId(req);
  const body = await readJson(req);

  const values = {
    profileId,
    desc: str(body, 'desc')!,
    amount: amount(body, 'amount')!.toFixed(2),
    ...(typeof body.date === 'string' ? { date: body.date } : {}),
    recurring: body.recurring === true,
  };

  const [created] = await getDb().insert(incomes).values(values).returning();
  return NextResponse.json(created, { status: 201 });
});

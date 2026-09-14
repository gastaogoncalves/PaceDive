import { NextResponse } from 'next/server';
import { and, desc, eq, gte, lte } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { expenses } from '@/db/schema';
import { amount, EXPENSE_TYPES, oneOf, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { faixaDoMes, mesDaQuery } from '@/lib/mes';

// GET /api/expenses?mes=AAAA-MM — gastos do mês (padrão: mês corrente).
// Recorrentes entram em todo mês a partir do lançamento, sem redigitar.
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const { inicio, fim } = faixaDoMes(mesDaQuery(req));

  const todos = await getDb()
    .select()
    .from(expenses)
    .where(eq(expenses.profileId, profileId))
    .orderBy(desc(expenses.date));

  const doMes = todos.filter(
    (e) => (e.date >= inicio && e.date <= fim) || (e.recurring && e.date <= fim),
  );
  return NextResponse.json(doMes);
});

// POST /api/expenses — body: { desc, amount: number, type: 'fixo' | 'variavel' }
// `amount` vai como string porque a coluna é numeric (evita erro de ponto flutuante).
export const POST = route(async (req) => {
  const body = await readJson(req);
  const profileId = await currentProfileId(req);
  const values = {
    profileId,
    ...(typeof body.date === 'string' ? { date: body.date } : {}),
    recurring: body.recurring === true,
    desc: str(body, 'desc')!,
    amount: amount(body, 'amount')!.toFixed(2),
    type: oneOf(body, 'type', EXPENSE_TYPES)!,
  };

  const [created] = await getDb().insert(expenses).values(values).returning();

  return NextResponse.json(created, { status: 201 });
});

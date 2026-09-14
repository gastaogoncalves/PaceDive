import { NextResponse } from 'next/server';
import { desc } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { expenses } from '@/db/schema';
import { amount, EXPENSE_TYPES, oneOf, readJson, route, str } from '@/lib/http';

// GET /api/expenses
export const GET = route(async () => {
  const rows = await getDb().select().from(expenses).orderBy(desc(expenses.createdAt));
  return NextResponse.json(rows);
});

// POST /api/expenses — body: { desc, amount: number, type: 'fixo' | 'variavel' }
// `amount` vai como string porque a coluna é numeric (evita erro de ponto flutuante).
export const POST = route(async (req) => {
  const body = await readJson(req);
  const values = {
    desc: str(body, 'desc')!,
    amount: amount(body, 'amount')!.toFixed(2),
    type: oneOf(body, 'type', EXPENSE_TYPES)!,
  };

  const [created] = await getDb().insert(expenses).values(values).returning();

  return NextResponse.json(created, { status: 201 });
});

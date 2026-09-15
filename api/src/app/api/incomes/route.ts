import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { incomes } from '@/db/schema';
import { amount, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { faixaDoMes, mesDaQuery } from '@/lib/mes';

// GET /api/incomes?mes=AAAA-MM — entradas do mês (padrão: mês corrente)
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const { inicio, fim } = faixaDoMes(mesDaQuery(req));

  // Entrada recorrente vale em todo mês a partir da data — igual aos gastos
  // fixos. Antes a lista filtrava só pelo mês da data, então o cartão do mês
  // mostrava "entrou R$ 3.800" (que vem do resumo, e projeta) e a lista logo
  // abaixo aparecia vazia.
  //
  // `until` é o fim da validade: é ele que impede o salário novo de reescrever
  // os meses em que você ganhava o antigo.
  const todas = await getDb()
    .select()
    .from(incomes)
    .where(eq(incomes.profileId, profileId))
    .orderBy(desc(incomes.date));

  const doMes = todas.filter((i) => {
    if (!i.recurring) return i.date >= inicio && i.date <= fim;
    return i.date <= fim && (!i.until || i.until >= inicio);
  });

  return NextResponse.json(doMes);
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
    ...(typeof body.until === 'string' ? { until: body.until } : {}),
    recurring: body.recurring === true,
  };

  const [created] = await getDb().insert(incomes).values(values).returning();
  return NextResponse.json(created, { status: 201 });
});

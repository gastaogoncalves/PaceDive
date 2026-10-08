import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { vales } from '@/db/schema';
import { amount, oneOf, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { faixaDoMes, mesDaQuery } from '@/lib/mes';
import { classificar } from '@/lib/classificador';
import { BENEFICIOS, saldoDosVales, TIPOS_DE_VALE } from '@/lib/vale';

// GET /api/vales?mes=AAAA-MM — os lançamentos de VA/VR do mês e o saldo de
// cada um (de sempre: o que sobra fica no cartão). Fora do Saldo do mês.
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const { inicio, fim } = faixaDoMes(mesDaQuery(req));
  const todos = await getDb()
    .select()
    .from(vales)
    .where(eq(vales.profileId, profileId))
    .orderBy(desc(vales.date), desc(vales.id));
  return NextResponse.json({
    saldo: saldoDosVales(todos.filter((v) => v.date <= fim)),
    itens: todos.filter((v) => v.date >= inicio && v.date <= fim),
  });
});

// POST /api/vales — body: { beneficio: 'VA'|'VR', tipo: 'credito'|'gasto', desc, amount, date? }
export const POST = route(async (req) => {
  const profileId = await currentProfileId(req);
  const body = await readJson(req);
  const tipo = oneOf(body, 'tipo', TIPOS_DE_VALE)!;
  const descricao = str(body, 'desc')!;
  const [criado] = await getDb()
    .insert(vales)
    .values({
      profileId,
      beneficio: oneOf(body, 'beneficio', BENEFICIOS)!,
      tipo,
      desc: descricao,
      amount: amount(body, 'amount')!.toFixed(2),
      ...(typeof body.date === 'string' ? { date: body.date } : {}),
      // gasto ganha categoria pelo mesmo classificador dos gastos
      category: tipo === 'gasto' ? (classificar(descricao).categoria ?? null) : null,
    })
    .returning();
  return NextResponse.json(criado, { status: 201 });
});

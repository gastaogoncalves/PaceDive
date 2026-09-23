import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { expenses } from '@/db/schema';
import { route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { faixaDoMes, mesDaQuery } from '@/lib/mes';

/**
 * GET /api/financeiro/categorias?mes=AAAA-MM
 *
 * Quanto foi em cada categoria no mês, e quanto foi por dia. É o que alimenta
 * a tela cheia do gráfico: a rosca por categoria e o detalhe dia a dia.
 *
 * Os dois recortes saem da MESMA consulta porque são a mesma pergunta vista de
 * ângulos diferentes — "pra onde foi o dinheiro deste mês". Em duas chamadas,
 * os totais divergiriam se um gasto entrasse entre uma e outra.
 */
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const { inicio, fim } = faixaDoMes(mesDaQuery(req));

  const todos = await getDb().select().from(expenses).where(eq(expenses.profileId, profileId));

  // Mesma regra do resto do app: recorrente vale em todo mês a partir da data.
  const doMes = todos.filter(
    (e) => (e.date >= inicio && e.date <= fim) || (e.recurring && e.date <= fim),
  );

  const porCategoria = new Map<string, { total: number; itens: number }>();
  const porDia = new Map<string, number>();

  for (const e of doMes) {
    const valor = Number(e.amount);
    // Sem categoria vira "outros" só na SAÍDA. No banco continua nulo, que é
    // "ninguém classificou ainda" — diferente de "classifiquei como outros".
    const cat = e.category ?? 'outros';
    const atual = porCategoria.get(cat) ?? { total: 0, itens: 0 };
    porCategoria.set(cat, { total: atual.total + valor, itens: atual.itens + 1 });

    // Recorrente lançado num mês anterior cai no dia equivalente deste mês.
    const dia =
      e.recurring && String(e.date) < inicio
        ? `${inicio.slice(0, 8)}${String(e.date).slice(8, 10)}`
        : String(e.date);
    porDia.set(dia, (porDia.get(dia) ?? 0) + valor);
  }

  return NextResponse.json({
    categorias: [...porCategoria.entries()]
      .map(([categoria, v]) => ({ categoria, ...v }))
      .sort((a, b) => b.total - a.total),
    dias: [...porDia.entries()]
      .map(([data, total]) => ({ data, total }))
      .sort((a, b) => a.data.localeCompare(b.data)),
    total: doMes.reduce((s, e) => s + Number(e.amount), 0),
  });
});

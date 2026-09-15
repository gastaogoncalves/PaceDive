import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { expenses, incomes } from '@/db/schema';
import { route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

// GET /api/financeiro/resumo?meses=6
//
// Devolve os N últimos meses de uma vez. Antes a tela buscava mês a mês, então
// cada toque na seta disparava 3 requisições e travava esperando — com o
// resumo, navegar entre meses é instantâneo e offline.
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const n = Math.min(24, Math.max(1, Number(new URL(req.url).searchParams.get('meses') ?? 6)));

  const db = getDb();
  const [gastos, entradas] = await Promise.all([
    db.select().from(expenses).where(eq(expenses.profileId, profileId)),
    db.select().from(incomes).where(eq(incomes.profileId, profileId)),
  ]);

  // Os N meses passados MAIS o próximo. O mês futuro é projeção: só entra
  // nele o que se repete (salário, gastos fixos) e o que você já lançou com
  // data lá na frente. Nada é inventado — é a mesma conta dos outros meses,
  // aplicada a um mês que ainda não aconteceu.
  const hoje = new Date();
  const meses: string[] = [];
  for (let i = n - 1; i >= -1; i--) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    meses.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  const mesAtual = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;

  // Um lançamento recorrente conta em todo mês a partir do lançamento, até o
  // mês em que foi encerrado (`until`). É o encerramento que preserva o
  // passado: o salário antigo continua valendo nos meses dele.
  const valeNoMes = (data: string, recorrente: boolean, mes: string, ate?: string | null) => {
    if (!recorrente) return data.slice(0, 7) === mes;
    if (data.slice(0, 7) > mes) return false;
    return !ate || ate.slice(0, 7) >= mes;
  };

  const resumo = meses.map((mes) => {
    const saidas = gastos
      .filter((g) => valeNoMes(String(g.date), g.recurring, mes))
      .reduce((s, g) => s + Number(g.amount), 0);
    const recebido = entradas
      .filter((e) => valeNoMes(String(e.date), e.recurring, mes, e.until ? String(e.until) : null))
      .reduce((s, e) => s + Number(e.amount), 0);
    return { mes, entradas: recebido, saidas, saldo: recebido - saidas, previsto: mes > mesAtual };
  });

  return NextResponse.json(resumo);
});

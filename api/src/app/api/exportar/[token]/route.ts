import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { expenses, incomes } from '@/db/schema';
import { route } from '@/lib/http';
import { faixaDoMes } from '@/lib/mes';
import { conferirLink, montarResumo, nomeDoArquivo, resumoHtml, resumoPdf, type Lancamento } from '@/lib/resumoArquivo';

type Ctx = { params: Promise<{ token: string }> };

// GET /api/exportar/:token — o arquivo do resumo do mês, pelo link assinado
// que POST /api/financeiro/exportar entregou. É rota de ENTRADA (o navegador
// não leva chave nem sessão): quem autoriza é a assinatura, que vale 10 min.
export const GET = route<Ctx>(async (_req, { params }) => {
  const segredo = process.env.API_KEY ?? (process.env.ALLOW_INSECURE_LOCAL === '1' ? 'local' : '');
  const pedido = segredo ? conferirLink((await params).token, segredo) : null;
  if (!pedido) {
    return new NextResponse('Link vencido ou inválido. Peça o resumo de novo pelo app.', {
      status: 410,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  const { inicio, fim } = faixaDoMes(pedido.mes);
  const db = getDb();
  const [todosGastos, todasEntradas] = await Promise.all([
    db.select().from(expenses).where(eq(expenses.profileId, pedido.perfil)),
    db.select().from(incomes).where(eq(incomes.profileId, pedido.perfil)),
  ]);

  // Mesma regra das telas: recorrente vale em todo mês a partir da data (e,
  // na entrada, até `until`). No resumo ele aparece no dia equivalente do mês.
  const noMes = (data: string) => {
    if (data >= inicio && data <= fim) return data;
    const dia = Math.min(Number(data.slice(8, 10)), Number(fim.slice(8, 10)));
    return `${pedido.mes}-${String(dia).padStart(2, '0')}`;
  };
  const gastos: Lancamento[] = todosGastos
    .filter((g) => (g.recurring ? String(g.date) <= fim : String(g.date) >= inicio && String(g.date) <= fim))
    .map((g) => ({ data: noMes(String(g.date)), descricao: g.desc, valor: Number(g.amount), categoria: g.category, fixo: g.type === 'fixo' }));
  const entradas: Lancamento[] = todasEntradas
    .filter((e) =>
      e.recurring
        ? String(e.date) <= fim && (!e.until || String(e.until) >= inicio)
        : String(e.date) >= inicio && String(e.date) <= fim,
    )
    .map((e) => ({ data: noMes(String(e.date)), descricao: e.desc, valor: Number(e.amount) }));

  const resumo = montarResumo(pedido.mes, entradas, gastos);
  const nome = nomeDoArquivo(pedido.mes, pedido.formato);
  const disposicao = `attachment; filename="${nome}"; filename*=UTF-8''${encodeURIComponent(nome)}`;
  const semCache = 'private, no-store';

  if (pedido.formato === 'html') {
    return new NextResponse(resumoHtml(resumo), {
      headers: { 'content-type': 'text/html; charset=utf-8', 'content-disposition': disposicao, 'cache-control': semCache },
    });
  }
  const pdf = await resumoPdf(resumo);
  return new NextResponse(Buffer.from(pdf), {
    headers: { 'content-type': 'application/pdf', 'content-disposition': disposicao, 'cache-control': semCache },
  });
});

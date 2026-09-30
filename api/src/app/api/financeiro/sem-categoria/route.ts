import { NextResponse } from 'next/server';
import { and, eq, isNull } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { expenses, purchaseItems } from '@/db/schema';
import { route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { entenderProduto } from '@/lib/produto';
import { revisarGastos, revisarProdutos } from '@/lib/semCategoria';

// GET /api/financeiro/sem-categoria — gastos e produtos (das notas) que estão
// sem categoria, com a sugestão das regras de hoje.
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const db = getDb();
  const [gastos, itens] = await Promise.all([
    db.select().from(expenses).where(and(eq(expenses.profileId, profileId), isNull(expenses.category))),
    db
      .select({ descricao: purchaseItems.descricao, unidade: purchaseItems.unidade, categoria: purchaseItems.categoria })
      .from(purchaseItems)
      .where(eq(purchaseItems.profileId, profileId)),
  ]);
  return NextResponse.json({ gastos: revisarGastos(gastos), produtos: revisarProdutos(itens) });
});

// POST /api/financeiro/sem-categoria — classifica o que já dá. Só PREENCHE o
// que está vazio: categoria que já existe (escolhida ou corrigida) nunca muda.
export const POST = route(async (req) => {
  const profileId = await currentProfileId(req);
  const db = getDb();

  const gastos = revisarGastos(
    await db.select().from(expenses).where(and(eq(expenses.profileId, profileId), isNull(expenses.category))),
  ).filter((g) => g.sugestao);
  for (const g of gastos) {
    await db
      .update(expenses)
      .set({ category: g.sugestao })
      .where(and(eq(expenses.id, g.id), eq(expenses.profileId, profileId), isNull(expenses.category)));
  }

  // Produto: a categoria gravada é DERIVADA do nome (ninguém escolhe à mão),
  // então vale regravar com a que o leitor de hoje reconhece.
  const itens = await db
    .select({ id: purchaseItems.id, descricao: purchaseItems.descricao, unidade: purchaseItems.unidade, categoria: purchaseItems.categoria })
    .from(purchaseItems)
    .where(eq(purchaseItems.profileId, profileId));
  let produtos = 0;
  for (const i of itens) {
    const p = entenderProduto(i.descricao, i.unidade);
    if (!p.reconhecido || !p.categoria || p.categoria === i.categoria) continue;
    await db
      .update(purchaseItems)
      .set({ categoria: p.categoria.slice(0, 48), marca: p.marca?.slice(0, 48) ?? null, cluster: p.cluster?.slice(0, 96) ?? null })
      .where(and(eq(purchaseItems.id, i.id), eq(purchaseItems.profileId, profileId)));
    produtos++;
  }

  return NextResponse.json({ gastos: gastos.length, produtos });
});

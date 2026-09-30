import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { expenses, purchaseItems, purchases } from '@/db/schema';
import { BadRequest, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { chaveDaUrl, dataDaChave, enriquecerItem, paraComparavel, paraHistorico } from '@/lib/compras';
import { gerarInsights } from '@/lib/insights';
import type { ItemNota } from '@/lib/nfceParser';

// Histórico de compras — é o que dá memória aos insights de preço.

export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const db = getDb();

  const notas = await db
    .select()
    .from(purchases)
    .where(eq(purchases.profileId, profileId))
    .orderBy(desc(purchases.date));

  const itens = await db
    .select()
    .from(purchaseItems)
    .where(eq(purchaseItems.profileId, profileId));

  return NextResponse.json(
    notas.map((n) => ({ ...n, itens: itens.filter((i) => i.purchaseId === n.id) })),
  );
});

/**
 * POST /api/purchases — grava uma nota lida e devolve os insights de preço.
 *
 * O corpo é a nota que ESTE servidor devolveu em /api/nfce; não confio nele
 * pra valor nenhum além do que dá pra validar, mas também não vale buscar de
 * novo na SEFAZ: a consulta é lenta e o órgão limita chamada repetida.
 */
export const POST = route(async (req) => {
  const body = await readJson(req);
  const profileId = await currentProfileId(req);
  const db = getDb();

  const chave = str(body, 'chave', false) ?? (body.url ? chaveDaUrl(String(body.url)) : null);
  if (!chave || !/^\d{44}$/.test(chave)) throw new BadRequest('chave de acesso inválida');

  const entrada = Array.isArray(body.itens) ? (body.itens as ItemNota[]) : [];
  if (entrada.length === 0) throw new BadRequest('a nota não tem itens');

  // A mesma nota lida duas vezes não pode virar dois históricos — o preço
  // apareceria comparado consigo mesmo.
  const [jaExiste] = await db.select().from(purchases).where(eq(purchases.chave, chave));

  // A chave é única no banco INTEIRO, não por perfil. Então a nota pode já
  // estar gravada por outra pessoa — e aí ela não pode voltar aqui, com os
  // itens e a loja de quem a leu primeiro.
  if (jaExiste && jaExiste.profileId !== profileId) {
    return NextResponse.json(
      { error: 'esta nota fiscal já foi registrada por outro perfil' },
      { status: 409 },
    );
  }
  if (jaExiste) {
    const gravados = await db
      .select()
      .from(purchaseItems)
      .where(eq(purchaseItems.purchaseId, jaExiste.id));
    return NextResponse.json(
      { compra: { ...jaExiste, itens: gravados }, insights: [], repetida: true },
      { status: 200 },
    );
  }

  const itens = entrada.map(enriquecerItem);

  // Se a nota não trouxer o total, soma os itens: é o valor que vira gasto.
  const total =
    typeof body.total === 'number' && body.total > 0
      ? body.total
      : itens.reduce((s, i) => s + i.valorTotal, 0);
  // Ordem de preferência pra data: a emissão da nota, depois o que o cliente
  // mandou, e só no fim o mês da chave — que é grosso (dia 1º) e serve de rede.
  const candidata = [body.dataEmissao, body.date].find(
    (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d),
  );
  const date = (candidata as string | undefined) ?? dataDaChave(chave);

  // Os insights saem do histórico ANTES de gravar esta nota: senão o item
  // recém-inserido viraria o "anterior" dele mesmo.
  const anteriores = await db
    .select({
      cluster: purchaseItems.cluster,
      marca: purchaseItems.marca,
      precoBase: purchaseItems.precoBase,
      valorUnitario: purchaseItems.valorUnitario,
      descricao: purchaseItems.descricao,
      unidade: purchaseItems.unidade,
      date: purchases.date,
      chave: purchases.chave,
    })
    .from(purchaseItems)
    .innerJoin(purchases, eq(purchaseItems.purchaseId, purchases.id))
    .where(eq(purchaseItems.profileId, profileId));

  const historico = anteriores.map(paraHistorico).filter((h) => h !== null);
  const insights = gerarInsights(itens.map(paraComparavel), historico, { chaveAtual: chave });

  const [compra] = await db
    .insert(purchases)
    .values({
      profileId,
      chave,
      estabelecimento: str(body, 'estabelecimento', false) ?? null,
      cnpj: str(body, 'cnpj', false)?.replace(/\D/g, '').slice(0, 14) ?? null,
      total: total > 0 ? total.toFixed(2) : null,
      date,
    })
    .returning();

  const gravados = await db
    .insert(purchaseItems)
    .values(
      itens.map((i) => ({
        purchaseId: compra.id,
        profileId,
        descricao: i.descricao,
        categoria: i.categoria,
        marca: i.marca,
        cluster: i.cluster,
        quantidade: i.quantidade.toFixed(3),
        unidade: i.unidade,
        valorUnitario: i.valorUnitario.toFixed(2),
        valorTotal: i.valorTotal.toFixed(2),
        precoBase: i.precoBase === null ? null : i.precoBase.toFixed(4),
        unidadeBase: i.unidadeBase,
      })),
    )
    .returning();

  // A nota também vira GASTO. Sem isso, escanear o cupom alimentava só o
  // histórico de preços e o dinheiro não aparecia no mês — que é a primeira
  // coisa que se espera de "adicionar gasto pelo QR code".
  const [gasto] = total > 0
    ? await db
        .insert(expenses)
        .values({
          profileId,
          desc: compra.estabelecimento ?? 'Compra',
          amount: total.toFixed(2),
          type: 'variavel',
          date,
        })
        .returning()
    : [null];

  return NextResponse.json(
    { compra: { ...compra, itens: gravados }, insights, gasto },
    { status: 201 },
  );
});

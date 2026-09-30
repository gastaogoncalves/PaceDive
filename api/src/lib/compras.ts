import type { ItemNota, NotaFiscal } from './nfceParser';
import { entenderProduto, precoPorBase } from './produto';
import type { HistoricoItem, ItemComparavel } from './insights';

// Ponte entre a nota crua e o que vale guardar.
//
// Os campos derivados (categoria, marca, cluster, preço por litro) são gravados
// AQUI, na ingestão, e não recalculados na hora de comparar. Motivo: o
// dicionário de marcas cresce com o tempo, e reprocessar nota de seis meses
// atrás com o dicionário de hoje mudaria o histórico por baixo dos insights.

export interface ItemEnriquecido extends ItemNota {
  categoria: string | null;
  marca: string | null;
  cluster: string | null;
  precoBase: number | null;
  unidadeBase: string | null;
  tamanho: string | null;
  variante: string | null;
  qualificador: string | null;
  quantidadeBase: number | null;
}

export function enriquecerItem(item: ItemNota): ItemEnriquecido {
  const p = entenderProduto(item.descricao, item.unidade);
  return {
    ...item,
    categoria: p.categoria,
    marca: p.marca,
    cluster: p.cluster,
    variante: p.variante,
    qualificador: p.qualificador,
    quantidadeBase: p.quantidadeBase,
    precoBase: precoPorBase(p, item.valorUnitario),
    unidadeBase: p.unidadeBase,
    tamanho: p.tamanho ? `${p.tamanho.valor}${p.tamanho.unidade}` : null,
  };
}

export const enriquecerNota = (nota: NotaFiscal): ItemEnriquecido[] =>
  nota.itens.map(enriquecerItem);

/** O formato que `gerarInsights` espera pro lado de agora. */
export const paraComparavel = (i: ItemEnriquecido): ItemComparavel => ({
  descricao: i.descricao,
  marca: i.marca,
  cluster: i.cluster,
  valorUnitario: i.valorUnitario,
  precoBase: i.precoBase,
  unidadeBase: i.unidadeBase,
  tamanho: i.tamanho,
  categoria: i.categoria,
  variante: i.variante,
  qualificador: i.qualificador,
  quantidadeBase: i.quantidadeBase,
  quantidade: i.quantidade,
});

/**
 * E pro lado do histórico, vindo do banco (numeric chega como string).
 *
 * O AGRUPAMENTO é recalculado a partir da descrição, não lido da coluna.
 *
 * Mudei de ideia sobre isso e vale registrar por quê. Congelar a chave na
 * ingestão protegia o histórico de mudar sozinho — mas quando o agrupador
 * melhorou, todo o histórico gravado ficou com chaves velhas, que não casam
 * com as novas: as comparações simplesmente param de acontecer, sem erro
 * nenhum. Recalcular na leitura faz o histórico se curar a cada correção.
 *
 * O que continua vindo do banco é o que depende do PREÇO pago (valor unitário
 * e preço por unidade base). Esse é fato consumado da compra e não se
 * recalcula. A coluna `cluster` fica como registro do que foi entendido na
 * época.
 */
export const paraHistorico = (linha: {
  cluster: string | null;
  unidade?: string | null;
  marca: string | null;
  precoBase: string | null;
  valorUnitario: string;
  descricao: string;
  date: string;
  chave?: string | null;
}): HistoricoItem | null => {
  const p = entenderProduto(linha.descricao, linha.unidade);
  if (!p.cluster) return null;
  const precoBase = linha.precoBase === null ? null : Number(linha.precoBase);
  return {
    cluster: p.cluster,
    marca: p.marca,
    precoBase,
    valorUnitario: Number(linha.valorUnitario),
    descricao: linha.descricao,
    date: linha.date,
    tamanho: p.tamanho ? `${p.tamanho.valor}${p.tamanho.unidade}` : null,
    quantidadeBase: p.quantidadeBase,
    chave: linha.chave ?? null,
  };
};

/** A chave de acesso vem no parâmetro `p` do QR, antes do primeiro `|`. */
export function chaveDaUrl(url: string): string | null {
  const p = new URL(url).searchParams.get('p') ?? '';
  const primeira = p.split('|')[0]?.replace(/\D/g, '') ?? '';
  return primeira.length === 44 ? primeira : null;
}

/** AAMM da chave (posições 2-6) -> data do 1º dia do mês, se a nota não disser. */
export function dataDaChave(chave: string): string {
  const ano = 2000 + Number(chave.slice(2, 4));
  const mes = chave.slice(4, 6);
  return `${ano}-${mes}-01`;
}

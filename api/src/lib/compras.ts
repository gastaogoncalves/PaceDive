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
}

export function enriquecerItem(item: ItemNota): ItemEnriquecido {
  const p = entenderProduto(item.descricao);
  return {
    ...item,
    categoria: p.categoria,
    marca: p.marca,
    cluster: p.cluster,
    variante: p.variante,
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
});

/**
 * E pro lado do histórico, vindo do banco (numeric chega como string).
 *
 * O tamanho é o único campo relido da descrição em vez de gravado: ele sai de
 * um regex sobre "1L"/"350ML", que não muda com o tempo — diferente de marca e
 * categoria, que dependem do dicionário e por isso ficam congeladas na coluna.
 */
export const paraHistorico = (linha: {
  cluster: string | null;
  marca: string | null;
  precoBase: string | null;
  valorUnitario: string;
  descricao: string;
  date: string;
}): HistoricoItem | null => {
  if (!linha.cluster) return null;
  const tam = entenderProduto(linha.descricao).tamanho;
  return {
    cluster: linha.cluster,
    marca: linha.marca,
    precoBase: linha.precoBase === null ? null : Number(linha.precoBase),
    valorUnitario: Number(linha.valorUnitario),
    descricao: linha.descricao,
    date: linha.date,
    tamanho: tam ? `${tam.valor}${tam.unidade}` : null,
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

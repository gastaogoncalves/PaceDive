import type { Produto } from './produto';

// Compara o preço de agora com o histórico do MESMO grupo de produto.
//
// A comparação é sempre por unidade base (litro/quilo). Comparar preço de
// etiqueta seria enganoso: 200ml a R$ 1,20 parece mais barato que 1L a R$ 4,00,
// e é 50% mais caro por litro.

export interface ItemComparavel {
  descricao: string;
  marca: string | null;
  cluster: string | null;
  valorUnitario: number;
  precoBase: number | null;
  unidadeBase: string | null;
  /** Ex.: "200ml" — só pra explicar a comparação quando o tamanho muda. */
  tamanho?: string | null;
  categoria?: string | null;
  variante?: string | null;
}

export interface HistoricoItem {
  cluster: string;
  marca: string | null;
  precoBase: number | null;
  valorUnitario: number;
  date: string;
  descricao: string;
  tamanho?: string | null;
}

export interface Insight {
  tipo: 'mais_caro' | 'mais_barato' | 'primeira_vez';
  descricao: string;
  /** Frase pronta pra mostrar na tela. */
  texto: string;
  diferenca?: number;
  percentual?: number;
}

const reais = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/ /g, ' ');

/** Centavos quando a diferença é pequena; reais quando é grande. */
function diferencaEmTexto(dif: number): string {
  const abs = Math.abs(dif);
  if (abs < 1) return `${Math.round(abs * 100)} centavos`;
  return reais(abs);
}

/**
 * Gera insights comparando os itens de uma compra com o histórico.
 *
 * Só compara dentro do mesmo cluster, e só quando os dois lados têm preço por
 * unidade base — sem isso a conta mentiria.
 */
export function gerarInsights(
  itens: ItemComparavel[],
  historico: HistoricoItem[],
): Insight[] {
  const saida: Insight[] = [];

  for (const item of itens) {
    if (!item.cluster) continue;

    // do mesmo grupo, mais recente primeiro
    const anteriores = historico
      .filter((h) => h.cluster === item.cluster)
      .sort((a, b) => b.date.localeCompare(a.date));

    if (anteriores.length === 0) {
      saida.push({
        tipo: 'primeira_vez',
        descricao: item.descricao,
        texto: `Primeira vez que você compra ${nomeCurto(item)}. Guardei o preço pra comparar na próxima.`,
      });
      continue;
    }

    const anterior = anteriores[0];

    // compara por unidade base quando os dois têm; senão, preço de etiqueta
    const agora = item.precoBase ?? item.valorUnitario;
    const antes = anterior.precoBase ?? anterior.valorUnitario;
    const comparandoPorBase = item.precoBase !== null && anterior.precoBase !== null;
    if (!Number.isFinite(agora) || !Number.isFinite(antes) || antes <= 0) continue;

    const dif = agora - antes;
    const pct = (dif / antes) * 100;

    // variação abaixo de 2% é ruído de arredondamento, não notícia
    if (Math.abs(pct) < 2) continue;

    const porUnidade = comparandoPorBase && item.unidadeBase ? ` por ${item.unidadeBase}` : '';
    const trocaDeMarca =
      item.marca && anterior.marca && item.marca !== anterior.marca
        ? ` (${anterior.marca} → ${item.marca})`
        : '';

    // Quando o tamanho muda, a conta por litro pode contrariar a etiqueta —
    // e aí a frase precisa dizer de onde veio, senão parece erro.
    const mudouTamanho =
      item.tamanho && anterior.tamanho && item.tamanho !== anterior.tamanho
        ? ` Comparei ${item.tamanho} com ${anterior.tamanho} pelo preço por ${item.unidadeBase}.`
        : '';

    saida.push({
      tipo: dif > 0 ? 'mais_caro' : 'mais_barato',
      descricao: item.descricao,
      diferenca: dif,
      percentual: pct,
      texto:
        `Você comprou ${nomeCurto(item)} ${diferencaEmTexto(dif)}${porUnidade} ` +
        `${dif > 0 ? 'mais caro' : 'mais barato'} que da última vez${trocaDeMarca}.${mudouTamanho}`,
    });
  }

  // o que mais variou primeiro; "primeira vez" fica no fim
  return saida.sort((a, b) => {
    if (a.tipo === 'primeira_vez') return 1;
    if (b.tipo === 'primeira_vez') return -1;
    return Math.abs(b.percentual ?? 0) - Math.abs(a.percentual ?? 0);
  });
}

/** "leite integral" em vez de "LEITE ITALAC INT 1L". */
function nomeCurto(item: ItemComparavel): string {
  const nome = [item.categoria, item.variante].filter(Boolean).join(' ');
  return nome || item.descricao.toLowerCase();
}

export function produtoParaComparavel(p: Produto, valorUnitario: number, precoBase: number | null): ItemComparavel {
  return {
    descricao: p.descricaoOriginal,
    marca: p.marca,
    cluster: p.cluster,
    valorUnitario,
    precoBase,
    unidadeBase: p.unidadeBase,
    tamanho: p.tamanho ? `${p.tamanho.valor}${p.tamanho.unidade}` : null,
    categoria: p.categoria,
    variante: p.variante,
  };
}

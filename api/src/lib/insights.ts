import type { Produto } from './produto';

// Compara o preço de agora com o histórico do MESMO grupo de produto.
//
// A comparação é sempre por unidade base (litro/quilo). Comparar preço de
// etiqueta seria enganoso: 200ml a R$ 1,20 parece mais barato que 1L a R$ 4,00,
// e é 50% mais caro por litro.
//
// As guardas abaixo existem porque a primeira versão produziu bobagem numa nota
// real de 100 itens: comparou a nota com ela mesma, comparou sachê de chá de
// 16g com chá de 250g, e despejou uma lista sem fim de avisos.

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
  qualificador?: string | null;
  variante?: string | null;
  /** Litros/quilos POR UNIDADE — usada pra medir o quanto os tamanhos diferem. */
  quantidadeBase?: number | null;
  /** Quantas unidades foram compradas — entra no impacto em reais. */
  quantidade?: number | null;
}

export interface HistoricoItem {
  cluster: string;
  marca: string | null;
  precoBase: number | null;
  valorUnitario: number;
  date: string;
  descricao: string;
  tamanho?: string | null;
  quantidadeBase?: number | null;
  /** Chave de acesso da nota de onde veio — pra uma nota não se comparar consigo. */
  chave?: string | null;
}

export interface Insight {
  tipo: 'mais_caro' | 'mais_barato';
  descricao: string;
  /** Frase pronta pra mostrar na tela. */
  texto: string;
  diferenca: number;
  percentual: number;
  /** Quanto essa diferença representa em reais NESTA compra. */
  impacto: number;
}

interface Opcoes {
  /** Nota sendo analisada: linhas dela ficam de fora da comparação. */
  chaveAtual?: string | null;
  /** Quantos avisos de cada lado. */
  limite?: number;
}

const reais = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/ /g, ' ');

/** Centavos quando a diferença é pequena; reais quando é grande. */
function diferencaEmTexto(dif: number): string {
  const abs = Math.abs(dif);
  if (abs < 1) return `${Math.round(abs * 100)} centavos`;
  return reais(abs);
}

// Acima disso os produtos não são a mesma coisa em embalagem diferente: são
// produtos diferentes que por azar caíram no mesmo grupo. Chá em sachê de 16g
// contra chá a granel de 250g dá 15x, e rendia "R$ 714 por kg mais barato".
const RAZAO_MAXIMA_DE_TAMANHO = 3;

/**
 * Gera insights comparando os itens de uma compra com o histórico.
 *
 * Devolve no máximo `limite` encarecimentos e `limite` baratinhos, ordenados
 * pelo IMPACTO EM REAIS desta compra — não pelo percentual. Um tempero que
 * subiu 40% pesa centavos; a carne que subiu 8% pesa no mês.
 */
export function gerarInsights(
  itens: ItemComparavel[],
  historico: HistoricoItem[],
  opcoes: Opcoes = {},
): Insight[] {
  const { chaveAtual = null, limite = 5 } = opcoes;
  const saida: Insight[] = [];

  // Cupom repete a mesma linha quando você leva duas unidades. Sem juntar,
  // sai um aviso idêntico pra cada uma e eles ocupam as 5 vagas do lado.
  // Junta só o que é literalmente o mesmo produto; as quantidades somam,
  // porque é isso que define o peso em reais.
  const agrupados = new Map<string, ItemComparavel>();
  for (const item of itens) {
    const chaveDoItem = `${item.cluster}|${item.descricao}`;
    const existente = agrupados.get(chaveDoItem);
    if (existente) {
      existente.quantidade = (existente.quantidade ?? 1) + (item.quantidade ?? 1);
    } else {
      agrupados.set(chaveDoItem, { ...item });
    }
  }

  for (const item of agrupados.values()) {
    if (!item.cluster) continue;

    // Do mesmo grupo, mais recente primeiro — e NUNCA da nota que está sendo
    // analisada: ler a mesma nota duas vezes fazia os itens dela se compararem
    // entre si ("comparei 100g com 2kg", os dois do mesmo cupom).
    const anteriores = historico
      .filter((h) => h.cluster === item.cluster && (!chaveAtual || h.chave !== chaveAtual))
      .sort((a, b) => b.date.localeCompare(a.date));

    if (anteriores.length === 0) continue;

    const anterior = anteriores[0];

    // Tamanhos parecidos? Sem isso, produtos distintos que caíram no mesmo
    // grupo geram números absurdos e com cara de verdade.
    if (
      item.quantidadeBase &&
      anterior.quantidadeBase &&
      item.quantidadeBase > 0 &&
      anterior.quantidadeBase > 0
    ) {
      const razao = item.quantidadeBase / anterior.quantidadeBase;
      if (razao > RAZAO_MAXIMA_DE_TAMANHO || razao < 1 / RAZAO_MAXIMA_DE_TAMANHO) continue;
    }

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

    // Quanto isso pesa de verdade nesta compra: a diferença por quilo vezes o
    // tanto que você levou. É por aqui que a lista é ordenada.
    const quantidade = item.quantidade ?? 1;
    const levado =
      comparandoPorBase && item.quantidadeBase ? quantidade * item.quantidadeBase : quantidade;

    saida.push({
      tipo: dif > 0 ? 'mais_caro' : 'mais_barato',
      descricao: item.descricao,
      diferenca: dif,
      percentual: pct,
      impacto: Math.abs(dif) * levado,
      texto:
        `${nomeCurto(item)} ${diferencaEmTexto(dif)}${porUnidade} ` +
        `${dif > 0 ? 'mais caro' : 'mais barato'} que da última vez${trocaDeMarca}.`,
    });
  }

  // Os que mais pesaram de cada lado. Uma nota de supermercado tem 100 linhas;
  // avisar sobre todas é o mesmo que não avisar sobre nenhuma.
  const porImpacto = (a: Insight, b: Insight) => b.impacto - a.impacto;
  const caros = saida.filter((i) => i.tipo === 'mais_caro').sort(porImpacto).slice(0, limite);
  const baratos = saida.filter((i) => i.tipo === 'mais_barato').sort(porImpacto).slice(0, limite);

  return [...caros, ...baratos];
}

/**
 * Nome legível do produto.
 *
 * Usa as palavras do grupo quando elas formam algo que dá pra ler, e cai na
 * descrição do cupom quando não: numa nota real o grupo virava "cr", "mancha"
 * ou "amar", e "Você comprou cr mais caro" não informa nada. A descrição é
 * feia, mas é exatamente o que está impresso no cupom.
 */
function nomeCurto(item: ItemComparavel): string {
  const nome = [item.categoria, item.qualificador, item.variante].filter(Boolean).join(' ');
  const legivel = (item.categoria?.length ?? 0) >= 4;
  return legivel ? nome : item.descricao;
}

export function produtoParaComparavel(
  p: Produto,
  valorUnitario: number,
  precoBase: number | null,
  quantidade = 1,
): ItemComparavel {
  return {
    descricao: p.descricaoOriginal,
    marca: p.marca,
    cluster: p.cluster,
    valorUnitario,
    precoBase,
    unidadeBase: p.unidadeBase,
    tamanho: p.tamanho ? `${p.tamanho.valor}${p.tamanho.unidade}` : null,
    categoria: p.categoria,
    qualificador: p.qualificador,
    variante: p.variante,
    quantidadeBase: p.quantidadeBase,
    quantidade,
  };
}

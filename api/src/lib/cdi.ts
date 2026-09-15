// Rendimento de investimento atrelado ao CDI.
//
// A taxa vem do Banco Central (série 12 do SGS: CDI diário, em % ao dia útil).
// Não é chute nem média: é a taxa que realmente valeu em cada dia. A série já
// exclui fim de semana e feriado — 07/09 não aparece, por exemplo — então
// capitalizar dia a dia sobre o que veio é o cálculo correto.

const SGS_CDI_DIARIO = 12;

export interface DiaCdi {
  /** AAAA-MM-DD */
  data: string;
  /** Em % ao dia útil, como o BC publica (ex.: 0.051660). */
  taxa: number;
}

export interface Rendimento {
  /** Quanto rendeu no período, antes do imposto. */
  bruto: number;
  /** Imposto de renda retido na fonte, pela tabela regressiva. */
  ir: number;
  /** O que sobra: bruto − ir. */
  liquido: number;
  /** Saldo atual estimado: aplicado + líquido. */
  saldoLiquido: number;
  dias: number;
  diasUteis: number;
  /** Alíquota usada, pra tela poder explicar de onde saiu o imposto. */
  aliquotaIr: number;
  /** % do CDI que este papel paga (1.3 = 130%). */
  percentualCdi: number;
}

/**
 * Lê "130% do CDI" e devolve 1.3.
 *
 * Devolve null pro que não sei calcular — conta corrente sem taxa, "CDI + 2%",
 * prefixado. Preferi não render nada a render um número inventado.
 */
export function percentualDoCdi(rate: string | null): number | null {
  if (!rate) return null;
  const m = /(\d+(?:[.,]\d+)?)\s*%\s*(?:d[oe]\s*)?cdi/i.exec(rate);
  if (!m) return null;
  const p = parseFloat(m[1].replace(',', '.'));
  return Number.isFinite(p) && p > 0 ? p / 100 : null;
}

const paraIso = (ddmmaaaa: string) => {
  const [d, m, a] = ddmmaaaa.split('/');
  return `${a}-${m}-${d}`;
};

const paraBr = (iso: string) => {
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
};

// A série muda uma vez por dia, no máximo. Buscar a cada requisição seria
// castigar a API do BC à toa e deixar a tela lenta.
let cache: { ate: string; serie: DiaCdi[]; expira: number } | null = null;
const VALIDADE_MS = 6 * 60 * 60 * 1000;

export async function serieCdi(desde: string): Promise<DiaCdi[]> {
  const hoje = new Date().toISOString().slice(0, 10);

  if (cache && cache.expira > Date.now() && cache.ate >= hoje && cache.serie[0]?.data <= desde) {
    return cache.serie.filter((d) => d.data >= desde);
  }

  const url =
    `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${SGS_CDI_DIARIO}/dados` +
    `?formato=json&dataInicial=${paraBr(desde)}&dataFinal=${paraBr(hoje)}`;

  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`Banco Central respondeu ${r.status}`);

  // O SGS responde HTTP 200 com um OBJETO de erro quando o intervalo não tem
  // dado — é o que acontece ao pedir o dia de hoje antes da publicação. Isso
  // não é falha de comunicação: é "ainda não existe taxa", e o certo é uma
  // série vazia (rendimento zero) em vez de um erro que apaga o cálculo todo.
  const cru = await r.json();
  if (!Array.isArray(cru)) return [];

  const serie = (cru as Array<{ data: string; valor: string }>)
    .map((d) => ({ data: paraIso(d.data), taxa: Number(d.valor) }))
    .filter((d) => Number.isFinite(d.taxa));

  cache = { ate: hoje, serie, expira: Date.now() + VALIDADE_MS };
  return serie;
}

// Tabela regressiva do IR sobre renda fixa, por prazo da aplicação.
const FAIXAS_IR: Array<[number, number]> = [
  [180, 0.225],
  [360, 0.2],
  [720, 0.175],
  [Infinity, 0.15],
];

export const aliquotaIr = (dias: number) => FAIXAS_IR.find(([ate]) => dias <= ate)![1];

/**
 * Capitaliza o CDI dia a dia e aplica o percentual do papel.
 *
 * O fator do dia é `1 + taxa_do_dia × percentual`, que é a convenção de
 * mercado pra "X% do CDI" — não é elevar a taxa ao percentual.
 *
 * NÃO desconta IOF. Ele só morde aplicação resgatada com menos de 30 dias, e
 * some por completo a partir daí; para posição parada, o número abaixo está
 * certo. Também não considera aporte novo depois da data de aplicação: o
 * cálculo é de um valor único parado desde então.
 */
export function calcularRendimento(
  aplicado: number,
  percentual: number,
  desde: string,
  serie: DiaCdi[],
): Rendimento {
  const dias = Math.max(
    0,
    Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(desde)) / 86_400_000),
  );

  const usados = serie.filter((d) => d.data >= desde);
  const fator = usados.reduce((f, d) => f * (1 + (d.taxa / 100) * percentual), 1);

  const bruto = aplicado * (fator - 1);
  const aliquota = aliquotaIr(dias);
  const ir = bruto * aliquota;

  return {
    bruto,
    ir,
    liquido: bruto - ir,
    saldoLiquido: aplicado + bruto - ir,
    dias,
    diasUteis: usados.length,
    aliquotaIr: aliquota,
    percentualCdi: percentual,
  };
}

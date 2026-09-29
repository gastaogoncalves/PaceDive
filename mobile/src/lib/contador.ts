// O contador: quanto tempo leva ir a um lugar ou fazer alguma coisa.
//
// Funções puras, sem relógio embutido — quem chama passa o `agora`. É o que
// deixa o teste conferir pausa, retomada e relógio mexido sem esperar nada.
//
// O cronômetro guarda MARCAS DE TEMPO, não uma contagem que sobe a cada
// segundo. Contagem para quando o app fecha ou o celular dorme; a marca de
// início continua valendo, e o tempo certo sai de uma subtração na volta.

/** Como você foi. "trem" cobre trem e metrô. */
export type Meio = 'a_pe' | 'bicicleta' | 'moto' | 'carro' | 'onibus' | 'trem';

export const MEIOS: { valor: Meio; rotulo: string }[] = [
  { valor: 'a_pe', rotulo: 'A pé' },
  { valor: 'bicicleta', rotulo: 'Bicicleta' },
  { valor: 'moto', rotulo: 'Moto' },
  { valor: 'carro', rotulo: 'Carro' },
  { valor: 'onibus', rotulo: 'Ônibus' },
  { valor: 'trem', rotulo: 'Trem/Metrô' },
];

export const rotuloDoMeio = (m: Meio | null | undefined) => MEIOS.find((x) => x.valor === m)?.rotulo ?? '';
export const ehMeio = (v: unknown): v is Meio => MEIOS.some((m) => m.valor === v);

/**
 * Uma marcação no caminho ("Estação"): o tempo total contado até ali e como
 * você foi no trecho que termina nela.
 */
export interface Marca {
  nome: string;
  /** Tempo contado do início até o ponto, em ms. */
  ms: number;
  meio: Meio | null;
}

/** Um trecho de uma medição salva: até onde foi, quanto levou e como. */
export interface Trecho {
  /** O ponto em que o trecho termina; `null` = a chegada. */
  ate: string | null;
  ms: number;
  meio: Meio | null;
}

export interface Cronometro {
  rotulo: string;
  /** Como está indo no trecho atual. */
  meio?: Meio | null;
  /** Os pontos já marcados nesta medição. */
  marcas?: Marca[];
  /** Quando começou (ms desde 1970). Vai pro registro salvo. */
  inicio: number;
  /** Tempo já contado antes da última pausa, em ms. */
  acumulado: number;
  /** Desde quando está rodando; `null` = pausado. */
  rodandoDesde: number | null;
}

export function iniciar(rotulo: string, agora: number, meio: Meio | null = null): Cronometro {
  return { rotulo, meio, marcas: [], inicio: agora, acumulado: 0, rodandoDesde: agora };
}

/**
 * Marca um ponto do caminho ("Estação"): o trecho até aqui fecha com o meio
 * atual, e o próximo começa com `proximoMeio` (ex.: moto até a estação,
 * trem depois dela).
 */
export function marcar(c: Cronometro, nome: string, proximoMeio: Meio | null, agora: number): Cronometro {
  const marca: Marca = { nome: nome.trim() || 'Ponto', ms: decorrido(c, agora), meio: c.meio ?? null };
  return { ...c, marcas: [...(c.marcas ?? []), marca], meio: proximoMeio };
}

/**
 * Aplica o que o GPS viu (pontos e chegada, cada um com a HORA em que
 * aconteceu) ao cronômetro — mesmo que o app só abra depois. O ponto entra
 * com o tempo daquele instante; a chegada pausa na hora exata em que você
 * chegou, não na hora em que abriu o app. Devolve se chegou.
 */
export function aplicarEventos(
  c: Cronometro,
  eventos: { tipo: 'ponto' | 'chegada'; nome: string; em: number }[],
): { crono: Cronometro; chegou: boolean } {
  let atual = c;
  const ordenados = [...eventos].filter((e) => e.em >= c.inicio).sort((a, b) => a.em - b.em);
  for (const e of ordenados) {
    if (e.tipo === 'ponto') {
      const ja = (atual.marcas ?? []).some((m) => m.nome.trim().toLowerCase() === e.nome.trim().toLowerCase());
      if (!ja) atual = marcar(atual, e.nome, atual.meio ?? null, e.em);
    } else {
      return { crono: pausar(atual, e.em), chegou: true };
    }
  }
  return { crono: atual, chegou: false };
}

/** Os trechos da medição, do início à chegada (`total` = tempo final). */
export function trechosDe(c: Pick<Cronometro, 'marcas' | 'meio'>, total: number): Trecho[] {
  const marcas = c.marcas ?? [];
  const trechos: Trecho[] = [];
  let antes = 0;
  for (const m of marcas) {
    trechos.push({ ate: m.nome, ms: Math.max(0, m.ms - antes), meio: m.meio });
    antes = m.ms;
  }
  trechos.push({ ate: null, ms: Math.max(0, total - antes), meio: c.meio ?? null });
  return trechos;
}

export function pausar(c: Cronometro, agora: number): Cronometro {
  if (c.rodandoDesde === null) return c;
  return { ...c, acumulado: decorrido(c, agora), rodandoDesde: null };
}

export function continuar(c: Cronometro, agora: number): Cronometro {
  if (c.rodandoDesde !== null) return c;
  return { ...c, rodandoDesde: agora };
}

/**
 * Tempo contado até `agora`, em ms.
 *
 * Nunca negativo: se o relógio do aparelho voltar (fuso, ajuste manual), o
 * trecho em andamento conta zero em vez de descontar o que já foi medido.
 */
export function decorrido(c: Cronometro, agora: number): number {
  const trecho = c.rodandoDesde === null ? 0 : Math.max(0, agora - c.rodandoDesde);
  return c.acumulado + trecho;
}

/**
 * Relógio do cronômetro: "00:03:27" — horas, minutos e segundos, sempre com
 * dois dígitos (pedido do dono). Os milésimos são medidos e guardados
 * (`millis`), mas não aparecem: ele preferiu o formato limpo.
 */
export function formatarRelogio(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${dois(Math.floor(total / 3600))}:${dois(Math.floor((total % 3600) / 60))}:${dois(total % 60)}`;
}

/** Duração de uma medição: o mesmo formato do relógio. */
export function formatarDuracao(ms: number): string {
  return formatarRelogio(ms);
}

export interface Registro {
  id: number;
  label: string;
  /** ISO — quando a medição começou. */
  startedAt: string;
  /** Arredondado, pra quem só lê segundos. */
  seconds: number;
  /** O tempo exato. `null` nas medições feitas antes dos milésimos. */
  millis?: number | null;
  /** Como foi (o meio do trecho mais longo, quando houve marcações). */
  mode?: Meio | null;
  /** Os trechos, quando houve pontos marcados no caminho. */
  segments?: Trecho[] | null;
  /** O caminho gravado pelo GPS ([lat, lng]) — só vai no envio; a lista não traz. */
  path?: [number, number][] | null;
}

/** O meio que "representa" a medição: o do trecho mais longo. */
export function meioPrincipal(trechos: Trecho[]): Meio | null {
  const comMeio = trechos.filter((t) => t.meio);
  if (!comMeio.length) return null;
  return comMeio.reduce((a, b) => (b.ms > a.ms ? b : a)).meio;
}

/** "Casa → Faculdade" → origem e destino (aceita →, ->, " até "). */
export function pontasDoRotulo(rotulo: string): { origem: string; destino: string } {
  const partes = rotulo.split(/\s*(?:→|->)\s*|\s+at[ée]\s+/i).map((p) => p.trim()).filter(Boolean);
  if (partes.length >= 2) return { origem: partes[0], destino: partes[partes.length - 1] };
  return { origem: 'Início', destino: 'Chegada' };
}

export interface ResumoDeTrecho {
  /** "Estação → Faculdade" */
  nome: string;
  meio: Meio | null;
  vezes: number;
  media: number;
  melhor: number;
}

/**
 * Médias por trecho entre pontos marcados, de todas as medições: é o que
 * responde "quanto leva da estação até a faculdade".
 */
export function resumirTrechos(registros: Registro[]): ResumoDeTrecho[] {
  const grupos = new Map<string, { nome: string; meio: Meio | null; tempos: number[]; quando: string }>();
  for (const r of registros) {
    const trechos = r.segments ?? [];
    if (trechos.length < 2) continue; // sem ponto marcado, é a rota inteira
    const { origem, destino } = pontasDoRotulo(r.label);
    let de = origem;
    for (const t of trechos) {
      const ate = t.ate ?? destino;
      const nome = `${de} → ${ate}`;
      const chave = `${chaveDoRotulo(nome)}|${t.meio ?? ''}`;
      const g = grupos.get(chave) ?? { nome, meio: t.meio, tempos: [], quando: r.startedAt };
      g.tempos.push(t.ms);
      if (r.startedAt > g.quando) g.quando = r.startedAt;
      grupos.set(chave, g);
      de = ate;
    }
  }
  return [...grupos.values()]
    .sort((a, b) => b.quando.localeCompare(a.quando))
    .map((g) => ({
      nome: g.nome,
      meio: g.meio,
      vezes: g.tempos.length,
      media: Math.round(g.tempos.reduce((a, b) => a + b, 0) / g.tempos.length),
      melhor: Math.min(...g.tempos),
    }));
}

/**
 * O tempo digitado na edição → ms. Aceita "00:25:10", "25:10" (min:seg) e
 * "25" (minutos). `null` se não der pra ler.
 */
export function lerDuracao(texto: string): number | null {
  const t = texto.trim().replace(',', '.');
  if (!t) return null;
  if (/^\d+(\.\d+)?$/.test(t)) {
    const min = Number(t);
    return min > 0 ? Math.round(min * 60 * 1000) : null;
  }
  const partes = t.split(':').map((p) => p.trim());
  if (partes.length < 2 || partes.length > 3 || partes.some((p) => !/^\d+$/.test(p))) return null;
  const n = partes.map(Number);
  const [h, m, sgs] = n.length === 3 ? n : [0, n[0], n[1]];
  if (m >= 60 && n.length === 3) return null;
  if (sgs >= 60) return null;
  const ms = ((h * 60 + m) * 60 + sgs) * 1000;
  return ms > 0 ? ms : null;
}

/** A duração de uma medição em ms — exata quando existe, senão pelos segundos. */
export function duracaoEmMs(r: Pick<Registro, 'seconds' | 'millis'>): number {
  return typeof r.millis === 'number' ? r.millis : r.seconds * 1000;
}

export interface Resumo {
  /** Como o nome foi escrito da última vez. */
  rotulo: string;
  /** De moto e a pé são tempos diferentes: cada meio tem o seu resumo. */
  meio: Meio | null;
  vezes: number;
  /** Os três em ms. */
  ultimo: number;
  media: number;
  melhor: number;
  /** Quando foi a última medição (ISO), pra ordenar pelo uso. */
  quando: string;
}

/** "Casa → Trabalho" e "casa → trabalho " são a mesma rota. */
const chaveDoRotulo = (r: string) => r.trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Um resumo por atividade, a mais recente primeiro.
 *
 * A média é o número que responde "quanto tempo isso costuma levar"; o
 * melhor e o último ficam do lado pra dar a noção de variação.
 */
export function resumir(registros: Registro[]): Resumo[] {
  const grupos = new Map<string, Registro[]>();
  for (const r of registros) {
    if (!chaveDoRotulo(r.label)) continue;
    const chave = `${chaveDoRotulo(r.label)}|${r.mode ?? ''}`;
    grupos.set(chave, [...(grupos.get(chave) ?? []), r]);
  }

  const resumos: Resumo[] = [];
  for (const lista of grupos.values()) {
    const ordenada = [...lista].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const tempos = ordenada.map(duracaoEmMs);
    resumos.push({
      rotulo: ordenada[0].label.trim(),
      meio: ordenada[0].mode ?? null,
      vezes: ordenada.length,
      ultimo: tempos[0],
      media: Math.round(tempos.reduce((s, t) => s + t, 0) / tempos.length),
      melhor: Math.min(...tempos),
      quando: ordenada[0].startedAt,
    });
  }
  return resumos.sort((a, b) => b.quando.localeCompare(a.quando));
}

// O contador: quanto tempo leva ir a um lugar ou fazer alguma coisa.
//
// Funções puras, sem relógio embutido — quem chama passa o `agora`. É o que
// deixa o teste conferir pausa, retomada e relógio mexido sem esperar nada.
//
// O cronômetro guarda MARCAS DE TEMPO, não uma contagem que sobe a cada
// segundo. Contagem para quando o app fecha ou o celular dorme; a marca de
// início continua valendo, e o tempo certo sai de uma subtração na volta.

export interface Cronometro {
  rotulo: string;
  /** Quando começou (ms desde 1970). Vai pro registro salvo. */
  inicio: number;
  /** Tempo já contado antes da última pausa, em ms. */
  acumulado: number;
  /** Desde quando está rodando; `null` = pausado. */
  rodandoDesde: number | null;
}

export function iniciar(rotulo: string, agora: number): Cronometro {
  return { rotulo, inicio: agora, acumulado: 0, rodandoDesde: agora };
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

/** Relógio do cronômetro: "0:07", "12:34", "1:02:03". */
export function formatarRelogio(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const dois = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${dois(m)}:${dois(s)}` : `${m}:${dois(s)}`;
}

/** Duração pra ler de relance: "45 s", "23 min", "1 h 05 min". */
export function formatarDuracao(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  if (s < 60) return `${s} s`;
  const minutos = Math.round(s / 60);
  if (minutos < 60) return `${minutos} min`;
  const h = Math.floor(minutos / 60);
  return `${h} h ${String(minutos % 60).padStart(2, '0')} min`;
}

export interface Registro {
  id: number;
  label: string;
  /** ISO — quando a medição começou. */
  startedAt: string;
  seconds: number;
}

export interface Resumo {
  /** Como o nome foi escrito da última vez. */
  rotulo: string;
  vezes: number;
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
    const chave = chaveDoRotulo(r.label);
    if (!chave) continue;
    grupos.set(chave, [...(grupos.get(chave) ?? []), r]);
  }

  const resumos: Resumo[] = [];
  for (const lista of grupos.values()) {
    const ordenada = [...lista].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const tempos = ordenada.map((r) => r.seconds);
    resumos.push({
      rotulo: ordenada[0].label.trim(),
      vezes: ordenada.length,
      ultimo: tempos[0],
      media: Math.round(tempos.reduce((s, t) => s + t, 0) / tempos.length),
      melhor: Math.min(...tempos),
      quando: ordenada[0].startedAt,
    });
  }
  return resumos.sort((a, b) => b.quando.localeCompare(a.quando));
}

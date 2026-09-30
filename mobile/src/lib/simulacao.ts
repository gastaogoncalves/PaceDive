// "Simular rota" (Contador): quanto deve levar ir de A até B, do jeito que
// você disser — a partir do que você já mediu.
//
// Ordem de confiança:
//   1. medido: você já fez A → B (desse jeito) — é a média.
//   2. volta: só mediu B → A — a volta costuma levar parecido.
//   3. trechos: dá pra montar o caminho juntando trechos e rotas medidos
//      (Casa → Estação de moto + Estação → Faculdade de trem).
//   4. distância: A e B são lugares salvos — linha reta com a folga das ruas,
//      na velocidade típica do meio.

import { duracaoEmMs, pontasDoRotulo, type Meio, type Registro } from './contador';
import type { Lugar } from './lugares';
import { metrosEntre } from './trajeto';

export interface Parte {
  de: string;
  para: string;
  ms: number;
  meio: Meio | null;
}

export type Simulacao =
  | { fonte: 'medido' | 'volta'; ms: number; vezes: number }
  | { fonte: 'trechos'; ms: number; partes: Parte[] }
  | { fonte: 'distancia'; ms: number; km: number; meio: Meio };

const chave = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

/** km/h de porta a porta (com semáforo, espera e caminhada até o ponto). */
export const VELOCIDADE: Record<Meio, number> = {
  a_pe: 4.5,
  bicicleta: 14,
  moto: 30,
  carro: 25,
  onibus: 16,
  trem: 30,
};
/** Rua não é linha reta: o caminho de verdade é ~35% maior. */
const FOLGA_DAS_RUAS = 1.35;

const media = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);

export function simularRota(
  registros: Registro[],
  lugares: Lugar[],
  de: string,
  para: string,
  meio: Meio | null,
): Simulacao | null {
  const [a, b] = [chave(de), chave(para)];
  if (!a || !b || a === b) return null;
  const serve = (m: Meio | null | undefined) => !meio || m === meio;

  // 1 e 2: a rota inteira, nos dois sentidos.
  const ida: number[] = [];
  const volta: number[] = [];
  for (const r of registros) {
    const p = pontasDoRotulo(r.label);
    if (!serve(r.mode)) continue;
    const [o, d] = [chave(p.origem), chave(p.destino)];
    if (o === a && d === b) ida.push(duracaoEmMs(r));
    else if (o === b && d === a) volta.push(duracaoEmMs(r));
  }
  if (ida.length) return { fonte: 'medido', ms: media(ida), vezes: ida.length };
  if (volta.length) return { fonte: 'volta', ms: media(volta), vezes: volta.length };

  // 3: o grafo dos trechos medidos (nos dois sentidos) — o caminho mais curto.
  const tempos = new Map<string, { de: string; para: string; meio: Meio | null; ms: number[] }>();
  const juntar = (x: string, y: string, ms: number, m: Meio | null) => {
    if (!serve(m) || chave(x) === chave(y)) return;
    for (const [p, q] of [
      [x, y],
      [y, x],
    ]) {
      const k = `${chave(p)}|${chave(q)}`;
      const e = tempos.get(k) ?? { de: p, para: q, meio: m, ms: [] };
      e.ms.push(ms);
      tempos.set(k, e);
    }
  };
  for (const r of registros) {
    const { origem, destino } = pontasDoRotulo(r.label);
    if (origem === 'Início') continue;
    const trechos = r.segments ?? [];
    if (trechos.length < 2) {
      juntar(origem, destino, duracaoEmMs(r), r.mode ?? null);
      continue;
    }
    let desde = origem;
    for (const t of trechos) {
      const ate = t.ate ?? destino;
      juntar(desde, ate, t.ms, t.meio);
      desde = ate;
    }
  }
  const vizinhos = new Map<string, Parte[]>();
  for (const e of tempos.values()) {
    const lista = vizinhos.get(chave(e.de)) ?? [];
    lista.push({ de: e.de, para: e.para, meio: e.meio, ms: media(e.ms) });
    vizinhos.set(chave(e.de), lista);
  }
  // Dijkstra simples (poucos lugares).
  const dist = new Map<string, number>([[a, 0]]);
  const veio = new Map<string, Parte>();
  const aberto = new Set([a]);
  const fechado = new Set<string>();
  while (aberto.size) {
    const atual = [...aberto].sort((x, y) => dist.get(x)! - dist.get(y)!)[0];
    aberto.delete(atual);
    if (atual === b) break;
    fechado.add(atual);
    for (const p of vizinhos.get(atual) ?? []) {
      const k = chave(p.para);
      if (fechado.has(k)) continue;
      const nova = dist.get(atual)! + p.ms;
      if (nova < (dist.get(k) ?? Infinity)) {
        dist.set(k, nova);
        veio.set(k, p);
        aberto.add(k);
      }
    }
  }
  if (dist.has(b)) {
    const partes: Parte[] = [];
    for (let k = b; k !== a; ) {
      const p = veio.get(k)!;
      partes.unshift(p);
      k = chave(p.de);
    }
    return { fonte: 'trechos', ms: dist.get(b)!, partes };
  }

  // 4: pela distância entre dois lugares salvos.
  const achar = (n: string) => lugares.find((l) => chave(l.nome) === chave(n));
  const [la, lb] = [achar(de), achar(para)];
  if (la && lb) {
    const km = (metrosEntre(la, lb) * FOLGA_DAS_RUAS) / 1000;
    const m = meio ?? 'carro';
    return { fonte: 'distancia', ms: Math.round((km / VELOCIDADE[m]) * 3_600_000), km, meio: m };
  }
  return null;
}

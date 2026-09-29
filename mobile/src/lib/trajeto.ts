// O caminho feito numa medição do Contador, gravado pelo GPS. Funções puras:
// quem chama passa as posições e a hora.
//
// Durante a medição cada leitura boa entra na lista (`juntarPonto`); ao
// salvar, o caminho é cortado na chegada e SIMPLIFICADO (Douglas–Peucker):
// uma reta de 2 km vira 2 pontos, uma curva guarda os que precisa. Assim uma
// hora de trajeto cabe em poucos KB.

import type { Posicao } from './lugares';

/** [lat, lng] — o formato guardado (compacto). */
export type Ponto = [number, number];

export interface PontoNoTempo {
  lat: number;
  lng: number;
  em: number;
}

/** Leitura com erro maior que isso (dentro de prédio, túnel) não entra. */
export const PRECISAO_MAXIMA = 50;
/** Parado no semáforo não enche a lista: só entra quem andou isso. */
export const PASSO_MINIMO = 8;
/** Tolerância da simplificação, em metros. */
export const TOLERANCIA = 8;
/** Teto do que vai pro servidor. */
export const MAXIMO_DE_PONTOS = 3000;

// Metros por grau (aproximação local — erro desprezível em poucos km).
const M_LAT = 110_540;
const mLng = (lat: number) => 111_320 * Math.cos((lat * Math.PI) / 180);

export function metrosEntre(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dx = (b.lng - a.lng) * mLng((a.lat + b.lat) / 2);
  const dy = (b.lat - a.lat) * M_LAT;
  return Math.hypot(dx, dy);
}

/** A lista com a leitura nova — ou a mesma lista, se a leitura não serve. */
export function juntarPonto(lista: PontoNoTempo[], pos: Posicao): PontoNoTempo[] {
  if (pos.precisao != null && pos.precisao > PRECISAO_MAXIMA) return lista;
  const ultimo = lista[lista.length - 1];
  if (ultimo && pos.em <= ultimo.em) return lista;
  if (ultimo && metrosEntre(ultimo, pos) < PASSO_MINIMO) return lista;
  return [...lista, { lat: pos.lat, lng: pos.lng, em: pos.em }];
}

/** Douglas–Peucker (sem recursão: trajeto longo não estoura a pilha). */
export function simplificar(pontos: Ponto[], tolerancia: number): Ponto[] {
  if (pontos.length <= 2) return pontos.slice();
  const lat0 = pontos[0][0];
  const xy = pontos.map(([la, ln]) => [ln * mLng(lat0), la * M_LAT]);
  const manter = new Uint8Array(pontos.length);
  manter[0] = manter[pontos.length - 1] = 1;
  const pilha: [number, number][] = [[0, pontos.length - 1]];
  while (pilha.length) {
    const [i, j] = pilha.pop()!;
    const [ax, ay] = xy[i];
    const [bx, by] = xy[j];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let pior = -1;
    let dist = 0;
    for (let k = i + 1; k < j; k++) {
      const [px, py] = xy[k];
      let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
      if (d > dist) {
        dist = d;
        pior = k;
      }
    }
    if (pior >= 0 && dist > tolerancia) {
      manter[pior] = 1;
      pilha.push([i, pior], [pior, j]);
    }
  }
  return pontos.filter((_, k) => manter[k]);
}

/**
 * O caminho pra salvar: só o que foi lido entre o início e a chegada,
 * simplificado e arredondado (5 casas ≈ 1 m). Menos de 2 pontos = sem caminho.
 */
export function trajetoParaSalvar(lista: PontoNoTempo[], desde: number, ate: number): Ponto[] | null {
  const dentro: Ponto[] = lista.filter((p) => p.em >= desde - 60_000 && p.em <= ate).map((p) => [p.lat, p.lng]);
  if (dentro.length < 2) return null;
  let tol = TOLERANCIA;
  let s = simplificar(dentro, tol);
  while (s.length > MAXIMO_DE_PONTOS) {
    tol *= 2;
    s = simplificar(dentro, tol);
  }
  const r = (v: number) => Math.round(v * 1e5) / 1e5;
  return s.map(([la, ln]) => [r(la), r(ln)]);
}

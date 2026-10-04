// Mapa de verdade sem SDK de mapa: os quadradinhos ("tiles") do
// OpenStreetMap (estilo claro/escuro da CARTO) postos lado a lado como
// imagens, e os caminhos desenhados por cima. Aqui ficam as contas puras:
// projeção (Web Mercator), enquadrar tudo na caixa e o MAPA DE CALOR das
// rotas — o trecho feito mais vezes fica mais forte, e viagens repetidas
// pela mesma rua viram UMA linha (não várias sobrepostas).

import type { Ponto } from './trajeto';

export const TAMANHO_DO_TILE = 256;
export const ZOOM_MAXIMO = 17;

/** Longitude/latitude → coordenada do mundo em [0, 1). */
export function mundo([lat, lng]: Ponto): { x: number; y: number } {
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return { x: (lng + 180) / 360, y: 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI) };
}

export interface Vista {
  /** Zoom contínuo (ex.: 13.4). */
  zoom: number;
  /** Centro, em coordenadas do mundo. */
  cx: number;
  cy: number;
  largura: number;
  altura: number;
}

/**
 * A vista que mostra todos os pontos com folga. `spanMinimo` (metros) evita
 * zoom absurdo quando é um ponto só (um lugar recém-escolhido).
 */
export function enquadrar(
  pontos: Ponto[],
  largura: number,
  altura: number,
  { margem = 0.14, spanMinimo = 600 }: { margem?: number; spanMinimo?: number } = {},
): Vista | null {
  if (!pontos.length || largura <= 0 || altura <= 0) return null;
  const m = pontos.map(mundo);
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const p of m) {
    x0 = Math.min(x0, p.x);
    x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y);
    y1 = Math.max(y1, p.y);
  }
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  // Metros → fração do mundo nessa latitude.
  const lat = pontos[0][0];
  const minimo = spanMinimo / (40_075_016 * Math.cos((lat * Math.PI) / 180));
  const w = Math.max(x1 - x0, minimo) * (1 + margem * 2);
  const h = Math.max(y1 - y0, minimo) * (1 + margem * 2);
  const zoom = Math.min(ZOOM_MAXIMO, Math.log2(Math.min(largura / (w * TAMANHO_DO_TILE), altura / (h * TAMANHO_DO_TILE))));
  return { zoom, cx, cy, largura, altura };
}

/** Onde o ponto cai na caixa, em px. */
export function naTela(v: Vista, p: Ponto): { x: number; y: number } {
  const escala = TAMANHO_DO_TILE * 2 ** v.zoom;
  const w = mundo(p);
  return { x: (w.x - v.cx) * escala + v.largura / 2, y: (w.y - v.cy) * escala + v.altura / 2 };
}

/** O contrário de `naTela`: um ponto tocado na caixa → [lat, lng]. */
export function doToque(v: Vista, x: number, y: number): Ponto {
  const escala = TAMANHO_DO_TILE * 2 ** v.zoom;
  const wx = v.cx + (x - v.largura / 2) / escala;
  const wy = v.cy + (y - v.altura / 2) / escala;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * wy))) * 180) / Math.PI;
  return [lat, wx * 360 - 180];
}

/** Quantos metros cabem num px, no centro da vista. */
export function metrosPorPixel(v: Vista): number {
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * v.cy))) * 180) / Math.PI;
  return (40_075_016 * Math.cos((lat * Math.PI) / 180)) / (TAMANHO_DO_TILE * 2 ** v.zoom);
}

export interface Tile {
  chave: string;
  z: number;
  x: number;
  y: number;
  left: number;
  top: number;
  tamanho: number;
}

/** Os tiles que cobrem a caixa (zoom inteiro, esticados pro zoom contínuo). */
export function tilesDaVista(v: Vista): Tile[] {
  const z = Math.max(0, Math.floor(v.zoom));
  const n = 2 ** z;
  const tamanho = TAMANHO_DO_TILE * 2 ** (v.zoom - z);
  const escala = TAMANHO_DO_TILE * 2 ** v.zoom;
  const x0 = v.cx - v.largura / 2 / escala;
  const y0 = v.cy - v.altura / 2 / escala;
  const out: Tile[] = [];
  for (let ty = Math.floor(y0 * n); ty < Math.ceil((v.cy + v.altura / 2 / escala) * n); ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor(x0 * n); tx < Math.ceil((v.cx + v.largura / 2 / escala) * n); tx++) {
      const x = ((tx % n) + n) % n;
      out.push({ chave: `${z}/${tx}/${ty}`, z, x, y: ty, left: (tx / n - x0) * escala, top: (ty / n - y0) * escala, tamanho });
    }
  }
  return out;
}

export interface TrechoDeCalor {
  /** Uma linha contínua com a mesma contagem do começo ao fim. */
  pontos: Ponto[];
  /** Em quantas viagens diferentes esse pedaço aparece. */
  vezes: number;
}

/**
 * O mapa de calor. Cada viagem é recortada em passos curtos e cada passo é
 * "grudado" no nó mais próximo já existente (a menos de `raio` metros) — é o
 * que junta a mesma rua feita 10 vezes com o GPS variando uns metros. Cada
 * ligação entre nós conta UMA vez por viagem (ida e volta na mesma rua, na
 * mesma viagem, não conta 2). As ligações seguidas com a mesma contagem
 * saem juntas numa linha só (menos desenho e sem "bolinhas" nas emendas).
 * Sai do menos feito pro mais feito, pra o mais forte ficar por cima.
 */
export function mapaDeCalor(trajetos: Ponto[][], raio: number): TrechoDeCalor[] {
  const validos = trajetos.filter((t) => t.length >= 2);
  if (!validos.length || raio <= 0) return [];
  const lat0 = validos[0][0][0];
  const kx = 111_320 * Math.cos((lat0 * Math.PI) / 180);
  const ky = 110_540;
  const nos: { x: number; y: number; sx: number; sy: number; n: number }[] = [];
  const grade = new Map<string, number[]>();
  const celula = (x: number, y: number) => `${Math.floor(x / raio)},${Math.floor(y / raio)}`;

  function no(x: number, y: number): number {
    const cx = Math.floor(x / raio);
    const cy = Math.floor(y / raio);
    let melhor = -1;
    let dist = raio;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const k of grade.get(`${cx + i},${cy + j}`) ?? []) {
          const d = Math.hypot(nos[k].x - x, nos[k].y - y);
          if (d < dist) {
            dist = d;
            melhor = k;
          }
        }
    if (melhor >= 0) {
      nos[melhor].sx += x;
      nos[melhor].sy += y;
      nos[melhor].n++;
      return melhor;
    }
    nos.push({ x, y, sx: x, sy: y, n: 1 });
    const c = celula(x, y);
    grade.set(c, [...(grade.get(c) ?? []), nos.length - 1]);
    return nos.length - 1;
  }

  const contagem = new Map<string, number>();
  const sequencias: number[][] = [];
  const passo = raio / 2;
  for (const t of validos) {
    const xy = t.map(([la, ln]) => [ln * kx, la * ky] as const);
    const seq: number[] = [];
    const empurrar = (x: number, y: number) => {
      const k = no(x, y);
      if (seq[seq.length - 1] !== k) seq.push(k);
    };
    empurrar(xy[0][0], xy[0][1]);
    for (let i = 1; i < xy.length; i++) {
      const [ax, ay] = xy[i - 1];
      const [bx, by] = xy[i];
      const d = Math.hypot(bx - ax, by - ay);
      const partes = Math.max(1, Math.ceil(d / passo));
      for (let s = 1; s <= partes; s++) empurrar(ax + ((bx - ax) * s) / partes, ay + ((by - ay) * s) / partes);
    }
    sequencias.push(seq);
    const desta = new Set<string>();
    for (let i = 1; i < seq.length; i++) {
      const [a, b] = seq[i - 1] < seq[i] ? [seq[i - 1], seq[i]] : [seq[i], seq[i - 1]];
      desta.add(`${a}|${b}`);
    }
    for (const k of desta) contagem.set(k, (contagem.get(k) ?? 0) + 1);
  }

  const paraPonto = (k: number): Ponto => [nos[k].sy / nos[k].n / ky, nos[k].sx / nos[k].n / kx];
  const chaveDe = (a: number, b: number) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const feitas = new Set<string>();
  const out: TrechoDeCalor[] = [];
  for (const seq of sequencias) {
    let atual: { nos: number[]; vezes: number } | null = null;
    const fechar = () => {
      if (atual && atual.nos.length >= 2) out.push({ pontos: atual.nos.map(paraPonto), vezes: atual.vezes });
      atual = null;
    };
    for (let i = 1; i < seq.length; i++) {
      const k = chaveDe(seq[i - 1], seq[i]);
      if (feitas.has(k)) {
        fechar();
        continue;
      }
      feitas.add(k);
      const vezes = contagem.get(k)!;
      if (!atual || atual.vezes !== vezes) {
        fechar();
        atual = { nos: [seq[i - 1]], vezes };
      }
      atual!.nos.push(seq[i]);
    }
    fechar();
  }
  return out.sort((x, y) => x.vezes - y.vezes);
}

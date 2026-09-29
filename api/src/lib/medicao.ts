import { BadRequest } from './http';

// Validação do que o Contador manda: meio de transporte e trechos entre
// pontos marcados (mobile/src/lib/contador.ts tem a mesma lista de meios).

export const MEIOS = ['a_pe', 'bicicleta', 'moto', 'carro', 'onibus', 'trem'] as const;
export type Meio = (typeof MEIOS)[number];

// Dois dias: mais que isso é cronômetro esquecido rodando, não medição.
export const MAXIMO_MS = 2 * 24 * 3600 * 1000;

export interface Trecho {
  ate: string | null;
  ms: number;
  meio: Meio | null;
}

export function lerMeio(v: unknown): Meio | null {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v !== 'string' || !(MEIOS as readonly string[]).includes(v)) throw new BadRequest('meio de transporte inválido');
  return v as Meio;
}

/** Trechos válidos, ou null (sem marcação). No máximo 20 pontos. */
export function lerTrechos(v: unknown): Trecho[] | null {
  if (v === undefined || v === null) return null;
  if (!Array.isArray(v) || v.length > 21) throw new BadRequest('trechos inválidos');
  const trechos = v.map((t) => {
    if (!t || typeof t !== 'object') throw new BadRequest('trecho inválido');
    const { ate, ms, meio } = t as Record<string, unknown>;
    if (ate !== null && (typeof ate !== 'string' || !ate.trim())) throw new BadRequest('nome do ponto inválido');
    if (typeof ms !== 'number' || !Number.isInteger(ms) || ms < 0 || ms > MAXIMO_MS) throw new BadRequest('tempo do trecho inválido');
    return { ate: ate === null ? null : (ate as string).trim().slice(0, 40), ms, meio: lerMeio(meio) };
  });
  return trechos.length ? trechos : null;
}

/** No máximo isso de pontos por medição (o app já manda simplificado). */
export const MAXIMO_DE_PONTOS = 4000;

/** O caminho gravado pelo GPS: [[lat, lng], …], ou null. */
export function lerTrajeto(v: unknown): [number, number][] | null {
  if (v === undefined || v === null) return null;
  if (!Array.isArray(v) || v.length > MAXIMO_DE_PONTOS) throw new BadRequest('trajeto inválido');
  const pontos = v.map((p) => {
    if (!Array.isArray(p) || p.length !== 2) throw new BadRequest('ponto do trajeto inválido');
    const [lat, lng] = p;
    if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      throw new BadRequest('ponto do trajeto inválido');
    }
    return [Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5] as [number, number];
  });
  return pontos.length >= 2 ? pontos : null;
}

/** Erro de coluna que ainda não existe no banco (o SQL novo não foi colado). */
export function faltaColuna(e: unknown): boolean {
  const c = (e as { code?: string; cause?: { code?: string } })?.code ?? (e as { cause?: { code?: string } })?.cause?.code;
  return c === '42703';
}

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

/** Erro de coluna que ainda não existe no banco (o SQL novo não foi colado). */
export function faltaColuna(e: unknown): boolean {
  const c = (e as { code?: string; cause?: { code?: string } })?.code ?? (e as { cause?: { code?: string } })?.cause?.code;
  return c === '42703';
}

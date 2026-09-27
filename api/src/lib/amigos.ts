// Regras puras do hub de amigos (testadas em amigos.test.ts, sem banco).

/** Sem letras que se confundem (0/O, 1/I/L): o código é lido em voz alta. */
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const TAMANHO_DO_CODIGO = 6;

export function novoCodigoDeAmigo(aleatorio: () => number): string {
  let c = '';
  for (let i = 0; i < TAMANHO_DO_CODIGO; i++) c += ALFABETO[Math.floor(aleatorio() * ALFABETO.length)];
  return c;
}

/** "abc 123" → "ABC123"; o que não é letra/número some. */
export function normalizarCodigo(texto: string): string {
  return texto.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, TAMANHO_DO_CODIGO);
}

export type Status = 'pendente' | 'aceita';

export interface Amizade {
  id: number;
  fromId: number;
  toId: number;
  status: string;
}

/** Quem é o outro numa amizade, visto por `eu`. */
export function outroLado(a: Amizade, eu: number): number {
  return a.fromId === eu ? a.toId : a.fromId;
}

/** A amizade entre os dois, em qualquer direção. */
export function amizadeEntre(lista: Amizade[], a: number, b: number): Amizade | undefined {
  return lista.find((x) => (x.fromId === a && x.toId === b) || (x.fromId === b && x.toId === a));
}

/** Só o convidado aceita; qualquer um dos dois pode desfazer. */
export function podeAceitar(a: Amizade, eu: number): boolean {
  return a.status === 'pendente' && a.toId === eu;
}

// ---- treino (as mesmas contas de mobile/src/lib/perfil.ts, no servidor) ----

export function somarDias(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Domingo da semana (a semana do app começa no domingo). */
export function inicioDaSemana(iso: string): string {
  const dia = new Date(`${iso}T12:00:00Z`).getUTCDay();
  return somarDias(iso, -dia);
}

export function treinosNaSemana(datas: string[], hoje: string): number {
  const inicio = inicioDaSemana(hoje);
  const fim = somarDias(inicio, 6);
  return new Set(datas.filter((d) => d >= inicio && d <= fim)).size;
}

/** Semanas seguidas com treino; a atual só conta se já tem treino. */
export function semanasSeguidas(datas: string[], hoje: string): number {
  const semanas = new Set(datas.map(inicioDaSemana));
  let semana = inicioDaSemana(hoje);
  if (!semanas.has(semana)) semana = somarDias(semana, -7);
  let n = 0;
  while (semanas.has(semana)) {
    n++;
    semana = somarDias(semana, -7);
  }
  return n;
}

/** "Hoje" no fuso do Brasil, em YYYY-MM-DD (o servidor roda em UTC). */
export function hojeNoBrasil(agora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora);
}

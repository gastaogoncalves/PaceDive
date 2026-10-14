// A rotina do dia (2.66.0, pedido do dono: "tudo que for marcado como
// recorrência todo dia deve aparecer", com checkbox, separado em manhã e
// tarde pra não ocupar espaço). Entra todo compromisso com repetição
// "Todo dia" que já começou. Antes do meio-dia (ou sem horário) = Manhã; do
// meio-dia em diante = Tarde. Função pura: serve o widget e o app.
//
// O widget marca SEM internet: a marcação fica no arquivo do aparelho e entra
// numa fila (`pendentes`) que vai pro servidor assim que der.

export interface ItemDaRotina {
  eventId: number;
  titulo: string;
  hora: string | null;
  cor: string;
}

export interface Marcacao {
  eventId: number;
  date: string;
  feito: boolean;
}

/** O que fica gravado no aparelho pro widget. */
export interface ArquivoDaRotina {
  itens: ItemDaRotina[];
  /** Por dia, os compromissos marcados como feitos. */
  marcados: Record<string, number[]>;
  /** Marcações feitas no widget que ainda não chegaram no servidor. */
  pendentes: Marcacao[];
}

export const ARQUIVO_VAZIO: ArquivoDaRotina = { itens: [], marcados: {}, pendentes: [] };

interface EventoDaRotina {
  id: number;
  title: string;
  date: string;
  time?: string | null;
  repeat?: string;
}

/** Hora (0–23) do texto "07:30", "7h", "19h30"; null sem hora. */
export function horaDe(t: string | null | undefined): number | null {
  const m = /^\s*(\d{1,2})/.exec(t ?? '');
  return m ? Number(m[1]) : null;
}

export function itensDaRotina(eventos: EventoDaRotina[], hoje: string, corDe: (e: EventoDaRotina) => string): ItemDaRotina[] {
  return eventos
    .filter((e) => e.repeat === 'diaria' && e.date <= hoje)
    .map((e) => ({ eventId: e.id, titulo: e.title, hora: e.time ?? null, cor: corDe(e) }))
    .sort((a, b) => (a.hora ?? '').localeCompare(b.hora ?? '') || a.titulo.localeCompare(b.titulo));
}

export interface LinhaDaRotina extends ItemDaRotina {
  feito: boolean;
}

export interface RotinaDeHoje {
  manha: LinhaDaRotina[];
  tarde: LinhaDaRotina[];
  feitos: number;
  total: number;
}

export function rotinaDeHoje(arquivo: ArquivoDaRotina, hoje: string): RotinaDeHoje {
  const feitosHoje = new Set(arquivo.marcados[hoje] ?? []);
  const linhas = arquivo.itens.map((i) => ({ ...i, feito: feitosHoje.has(i.eventId) }));
  const tarde = (i: ItemDaRotina) => (horaDe(i.hora) ?? 0) >= 12;
  return {
    manha: linhas.filter((i) => !tarde(i)),
    tarde: linhas.filter(tarde),
    feitos: linhas.filter((i) => i.feito).length,
    total: linhas.length,
  };
}

/** Marca ou desmarca (o contrário do que está) e põe na fila pro servidor. */
export function alternar(arquivo: ArquivoDaRotina, eventId: number, date: string): ArquivoDaRotina {
  const doDia = arquivo.marcados[date] ?? [];
  const feito = !doDia.includes(eventId);
  const novoDia = feito ? [...doDia, eventId] : doDia.filter((id) => id !== eventId);
  return {
    ...arquivo,
    marcados: { ...arquivo.marcados, [date]: novoDia },
    // a última marcação do mesmo item no mesmo dia é a que vale
    pendentes: [...arquivo.pendentes.filter((p) => !(p.eventId === eventId && p.date === date)), { eventId, date, feito }],
  };
}

/**
 * Junta o que o servidor sabe com o que ainda está na fila (a fila vence:
 * é mais nova) e guarda só os últimos 7 dias.
 */
export function juntarMarcados(
  arquivo: ArquivoDaRotina,
  doServidor: { eventId: number; date: string }[],
  hoje: string,
  seteDiasAtras: string,
): ArquivoDaRotina {
  const marcados: Record<string, number[]> = {};
  for (const m of doServidor) (marcados[m.date] ??= []).push(m.eventId);
  for (const p of arquivo.pendentes) {
    const dia = marcados[p.date] ?? [];
    marcados[p.date] = p.feito ? [...new Set([...dia, p.eventId])] : dia.filter((id) => id !== p.eventId);
  }
  for (const d of Object.keys(marcados)) if (d < seteDiasAtras || d > hoje) delete marcados[d];
  return { ...arquivo, marcados };
}

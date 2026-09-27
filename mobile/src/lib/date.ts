// Helpers de data em horário local. Nada de `new Date('2026-09-14')`, que o JS
// interpreta como UTC e faz o "hoje" virar ontem dependendo do fuso.

import { MASCARA, valoresOcultos } from './privacidade';

export const WEEKDAYS_SHORT = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
export const WEEKDAYS_FULL = [
  'domingo',
  'segunda',
  'terça',
  'quarta',
  'quinta',
  'sexta',
  'sábado',
];

const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

/** Date -> 'YYYY-MM-DD' no fuso local. */
export function toISODate(d: Date): string {
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** 'YYYY-MM-DD' -> Date local (meia-noite). */
export function fromISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const todayISO = () => toISODate(new Date());

export function addDays(iso: string, n: number): string {
  const d = fromISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

/** Índice do dia da semana (0 = domingo), compatível com Habit.days. */
export const weekdayIndex = (iso: string) => fromISODate(iso).getDay();

/** 'Hoje', 'Amanhã', 'Ontem' ou '14 de setembro'. */
export function humanDate(iso: string): string {
  const today = todayISO();
  if (iso === today) return 'Hoje';
  if (iso === addDays(today, 1)) return 'Amanhã';
  if (iso === addDays(today, -1)) return 'Ontem';
  const d = fromISODate(iso);
  return `${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

/** 'quinta, 14 de setembro' — cabeçalho da tela Hoje. */
export function longDate(iso: string): string {
  const d = fromISODate(iso);
  return `${WEEKDAYS_FULL[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

export const monthLabel = (iso: string) => MONTHS[fromISODate(iso).getMonth()];

/** Vencida = tem prazo, o prazo já passou e não está concluída. */
export const isOverdue = (dueDate: string | null, done: boolean) =>
  !!dueDate && !done && dueDate < todayISO();

export const isToday = (iso: string | null) => !!iso && iso === todayISO();

/** 1234.5 -> 'R$ 1.234,50'. Com "ocultar valores" ligado, 'R$ *.***,**'. */
export function money(value: number): string {
  if (valoresOcultos()) return `R$ ${MASCARA}`;
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });
}

/** Data ISO completa -> '13 set' (usado na lista de notas). */
export function shortStamp(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
}

// No site não há widget.
import type { AppEvent } from '../data/types';

export const NOMES_DOS_WIDGETS = [] as const;
export function atualizarWidget(_eventos: AppEvent[]): void {}
export function registrarWidget(): void {}
export async function sincronizarRotina(): Promise<void> {}
export function marcarNoWidget(_eventId: number, _date: string, _feito: boolean): void {}

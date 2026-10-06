import { fromISODate, humanDate, todayISO } from './date';

/** "Hoje", "14 de setembro" e, de outro ano, "14 de setembro de 2025". */
export function dataDaCompra(iso: string): string {
  const texto = humanDate(iso);
  return iso.slice(0, 4) === todayISO().slice(0, 4) ? texto : `${texto} de ${fromISODate(iso).getFullYear()}`;
}

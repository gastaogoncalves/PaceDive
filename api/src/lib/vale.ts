// VA/VR: o que vale validar e somar, sem banco (teste em vale.test.ts).
//
// O saldo do vale é de SEMPRE (crédito que sobra num mês continua no cartão),
// separado por benefício. Nada daqui entra no Saldo do Financeiro.

export const BENEFICIOS = ['VA', 'VR'] as const;
export type Beneficio = (typeof BENEFICIOS)[number];
export const TIPOS_DE_VALE = ['credito', 'gasto'] as const;
export type TipoDeVale = (typeof TIPOS_DE_VALE)[number];

export interface MovimentoDoVale {
  beneficio: string;
  tipo: string;
  amount: string | number;
}

/** Saldo de cada benefício: créditos menos gastos, em centavos inteiros pra não somar erro. */
export function saldoDosVales(movs: MovimentoDoVale[]): Record<Beneficio, number> {
  const centavos: Record<Beneficio, number> = { VA: 0, VR: 0 };
  for (const m of movs) {
    if (m.beneficio !== 'VA' && m.beneficio !== 'VR') continue;
    const c = Math.round(Number(m.amount) * 100);
    if (!Number.isFinite(c)) continue;
    centavos[m.beneficio] += m.tipo === 'credito' ? c : -c;
  }
  return { VA: centavos.VA / 100, VR: centavos.VR / 100 };
}

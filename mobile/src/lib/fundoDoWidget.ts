// Fundo dos widgets da tela inicial (2.66.6, pedido do dono: "branco e menos
// transparente, pode ser uma configuração"). O widget fica em cima do papel
// de parede de cada pessoa, então ela escolhe o quanto ele aparece por trás.
// Perfil → Personalização → Fundo dos widgets. Fica no aparelho.

export type FundoDoWidget = 'vidro' | 'claro' | 'branco' | 'solido';

export const FUNDOS: { valor: FundoDoWidget; rotulo: string; opacidade: number }[] = [
  { valor: 'vidro', rotulo: 'Vidro', opacidade: 0.3 },
  { valor: 'claro', rotulo: 'Claro', opacidade: 0.6 },
  { valor: 'branco', rotulo: 'Branco', opacidade: 0.85 },
  { valor: 'solido', rotulo: 'Sólido', opacidade: 1 },
];

export const FUNDO_PADRAO: FundoDoWidget = 'branco';

/** Lê o que veio do arquivo; qualquer coisa estranha vira o padrão. */
export function lerFundo(bruto: unknown): FundoDoWidget {
  return FUNDOS.some((f) => f.valor === bruto) ? (bruto as FundoDoWidget) : FUNDO_PADRAO;
}

export function opacidadeDoFundo(f: FundoDoWidget): number {
  return (FUNDOS.find((x) => x.valor === f) ?? FUNDOS[2]).opacidade;
}

// Escala de espaçamento 4/8.
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 16,
  xl: 20,
  xxl: 28,
  pill: 999,
} as const;

// Alvo de toque mínimo: Apple HIG pede 44pt, Material pede 48dp.
// Usamos 48 como padrão e 44 como piso absoluto em linhas densas.
export const touch = {
  min: 48,
  dense: 44,
} as const;

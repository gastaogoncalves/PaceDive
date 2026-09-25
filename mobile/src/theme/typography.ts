import { TextStyle } from 'react-native';

// Escala tipográfica única do app. Antes os tamanhos eram literais espalhados
// pelas telas (13.5, 12.5, 14.5...) — agora todo texto sai daqui.
// Sora nos títulos, Manrope no corpo (as duas do protótipo), carregadas em App.tsx.

export const fontFamily = {
  heading: 'Sora_600SemiBold',
  headingBold: 'Sora_700Bold',
  body: 'Manrope_400Regular',
  bodyMedium: 'Manrope_500Medium',
  bodyBold: 'Manrope_700Bold',
} as const;

export const type = {
  display: { fontFamily: fontFamily.headingBold, fontSize: 28, lineHeight: 34 },
  title: { fontFamily: fontFamily.headingBold, fontSize: 20, lineHeight: 26 },
  heading: { fontFamily: fontFamily.heading, fontSize: 17, lineHeight: 23 },
  subheading: { fontFamily: fontFamily.heading, fontSize: 15, lineHeight: 21 },
  body: { fontFamily: fontFamily.body, fontSize: 15, lineHeight: 22 },
  bodyMedium: { fontFamily: fontFamily.bodyMedium, fontSize: 15, lineHeight: 22 },
  callout: { fontFamily: fontFamily.body, fontSize: 13, lineHeight: 19 },
  caption: { fontFamily: fontFamily.bodyMedium, fontSize: 12, lineHeight: 16 },
  // Legenda embaixo do ícone da barra de abas
  tabLabel: { fontFamily: fontFamily.bodyMedium, fontSize: 11, lineHeight: 14 },
  // Rótulo de seção em caixa alta
  overline: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  // Números alinhados (valores, contadores) — evita o texto "dançar" ao atualizar
  numeric: { fontFamily: fontFamily.bodyBold, fontSize: 15, fontVariant: ['tabular-nums'] },
  numericLarge: { fontFamily: fontFamily.headingBold, fontSize: 26, fontVariant: ['tabular-nums'] },
  // O relógio do contador: grande pra ler de longe, com dígitos de largura
  // fixa pra não tremer a cada segundo
  cronometro: {
    fontFamily: fontFamily.headingBold,
    fontSize: 56,
    lineHeight: 64,
    fontVariant: ['tabular-nums'],
  },
} satisfies Record<string, TextStyle>;

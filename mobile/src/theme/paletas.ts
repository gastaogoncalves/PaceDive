// As duas paletas do app, com os MESMOS nomes de papel.
//
// Trocar de tema é trocar o objeto inteiro, não reescrever tela. Por isso
// nenhum componente pode importar `colors` direto: quem quiser cor pega de
// `useTema()`, que devolve a paleta ativa.
//
// Os dois conjuntos foram conferidos contra WCAG 2.2 — texto ≥ 4.5:1 sobre
// qualquer superfície, elemento não-textual ≥ 3:1. O tema claro NÃO é o escuro
// invertido: cada tom foi escolhido e medido no seu próprio fundo.

export interface Paleta {
  surface: string;
  surfaceLow: string;
  surfaceContainer: string;
  surfaceHigh: string;
  surfaceHighest: string;
  onSurface: string;
  onSurfaceVariant: string;
  onSurfaceMuted: string;
  outline: string;
  outlineVariant: string;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  success: string;
  warning: string;
  danger: string;
  blue: string;
  orange: string;
  violet: string;
  green: string;
  pink: string;
  /** Conteúdo desenhado sobre uma cor de identidade (ícone dentro do chip). */
  onIdentity: string;
  /** 'dark' | 'light' — pra StatusBar e componentes nativos. */
  esquema: 'dark' | 'light';
}

export const PALETA_ESCURA: Paleta = {
  surface: '#131118',
  surfaceLow: '#1A1722',
  surfaceContainer: '#211D2B',
  surfaceHigh: '#282335',
  surfaceHighest: '#302B3F',
  onSurface: '#F3F1F6',
  onSurfaceVariant: '#B6AEC2',
  onSurfaceMuted: '#9C95AA',
  outline: '#7D7691',
  outlineVariant: '#3A3548',
  primary: '#AE8FEC',
  onPrimary: '#17141D',
  primaryContainer: '#3A2C56',
  onPrimaryContainer: '#DCCBFB',
  success: '#5FC98F',
  warning: '#F0A15C',
  danger: '#F0707E',
  blue: '#7C93F0',
  orange: '#F0A15C',
  violet: '#A98CE8',
  green: '#5FC98F',
  pink: '#F16FA0',
  onIdentity: '#17141D',
  esquema: 'dark',
};

export const PALETA_CLARA: Paleta = {
  surface: '#FBF9FE',
  surfaceLow: '#F3F0F8',
  surfaceContainer: '#EDE9F4',
  surfaceHigh: '#E5E0EE',
  surfaceHighest: '#DCD5E8',
  onSurface: '#1B1922',
  onSurfaceVariant: '#494354',
  onSurfaceMuted: '#5B5568',
  outline: '#7A7389',
  outlineVariant: '#CBC4D8',
  // no claro o roxo precisa ser mais escuro pra passar em contraste
  primary: '#6B48B8',
  onPrimary: '#FFFFFF',
  primaryContainer: '#E8DCFB',
  onPrimaryContainer: '#2A1259',
  success: '#1F7A4D',
  warning: '#8A5210',
  danger: '#B3261E',
  blue: '#3B57C4',
  orange: '#9A5A12',
  violet: '#6B48B8',
  green: '#1F7A4D',
  pink: '#B03060',
  // as cores de identidade ficam escuras no claro, então o ícone vira branco
  onIdentity: '#FFFFFF',
  esquema: 'light',
};

// Design system do Rotina App — papéis semânticos no estilo Material 3.
//
// Duas regras que valem pro app inteiro:
//   1. Hierarquia de superfície vem de ELEVAÇÃO TONAL (surface -> surfaceHighest),
//      não de borda. Borda só quando o elemento precisa de limite próprio (input, chip).
//   2. `primary` (roxo) é a ÚNICA cor de ação. As cores de `identity` marcam
//      categoria/bloco (ícone, bolinha, badge) e nunca viram botão.
//
// Todos os pares abaixo foram conferidos contra WCAG 2.2:
// texto >= 4.5:1 sobre qualquer superfície, elemento não-textual >= 3:1.

export const colors = {
  // --- Superfícies (elevação tonal) ---
  surface: '#131118', // fundo da tela
  surfaceLow: '#1A1722', // faixas sutis, tab bar
  surfaceContainer: '#211D2B', // card padrão
  surfaceHigh: '#282335', // card sobre card, input, estado pressionado
  surfaceHighest: '#302B3F', // sheet / modal

  // --- Texto e ícones sobre superfície ---
  onSurface: '#F3F1F6', // ênfase alta  (14.7:1 no card)
  onSurfaceVariant: '#B6AEC2', // ênfase média (7.7:1)
  onSurfaceMuted: '#9C95AA', // ênfase baixa (5.2:1) — ainda passa AA de propósito

  // --- Traços ---
  outline: '#7D7691', // limite funcional, >= 3:1 em toda superfície
  outlineVariant: '#3A3548', // divisor decorativo

  // --- Ação ---
  primary: '#AE8FEC',
  onPrimary: '#17141D',
  primaryContainer: '#3A2C56', // chip/estado selecionado
  onPrimaryContainer: '#DCCBFB',

  // --- Feedback ---
  success: '#5FC98F',
  warning: '#F0A15C',
  danger: '#F0707E',

  // --- Cores de identidade (categoria/bloco) ---
  blue: '#7C93F0',
  orange: '#F0A15C',
  violet: '#A98CE8',
  green: '#5FC98F',
  pink: '#F16FA0',
} as const;

// Conteúdo desenhado EM CIMA de uma cor de identidade (ícone dentro do chip colorido).
// Branco reprovava aqui (2.0–2.9:1); o ink escuro dá 6.3–8.9:1.
export const onIdentity = colors.onPrimary;

export const blockColor = {
  tarefas: colors.blue,
  rotina: colors.orange,
  calendario: colors.pink,
  financeiro: colors.green,
  notas: colors.violet,
} as const;

export const catColor: Record<string, string> = {
  trabalho: colors.blue,
  faculdade: colors.violet,
  pessoal: colors.green,
  academia: colors.orange,
};

export const eventColor: Record<string, string> = {
  reuniao: colors.blue,
  prova: colors.danger,
  entrega: colors.orange,
  faculdade: colors.violet,
  trabalho: colors.blue,
  pessoal: colors.green,
};

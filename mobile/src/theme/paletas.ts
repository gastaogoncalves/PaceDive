import { construirFamilia } from './tonal';
import { COR_DO_APP } from './marca';

// As duas paletas do app, com os MESMOS nomes de papel.
//
// Trocar de tema é trocar o objeto inteiro, não reescrever tela. Por isso
// nenhum componente pode importar `colors` direto: quem quiser cor pega de
// `useTema()`, que devolve a paleta ativa.
//
// Os tons não são mais escritos à mão: vêm de `construirFamilia`, que os
// deriva de UMA cor e confere cada um contra WCAG 2.2 — texto ≥ 4.5:1 sobre
// qualquer superfície, elemento não-textual ≥ 3:1. O tema claro NÃO é o escuro
// invertido: cada tabela foi medida no seu próprio fundo.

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
  /** A marca em texto pequeno — link, rótulo, valor. Ver `tonal.ts`. */
  primaryText: string;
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

// As cores de identidade NÃO são derivadas da semente, e isso é de propósito.
//
// Elas marcam CATEGORIA (mercado, saúde, academia...), e categoria se lê pela
// diferença entre elas. Gerar as cinco a partir de um matiz só entregaria
// cinco variações da mesma cor — bonito e inútil, porque a bolinha deixaria de
// dizer qual é qual. O que muda com o tema é só a luminosidade, pra cada uma
// continuar passando em contraste no seu fundo.
const IDENTIDADE_ESCURA = {
  success: '#5FC98F',
  // Âmbar, e não laranja: com a cor do app virando laranja, o laranja de
  // categoria ficou a um passo da cor de ação (#F29A5F contra #F0A15C — a
  // mesma cor, na prática). A regra do projeto é que a cor de ação seja única,
  // e uma bolinha de categoria indistinguível de um botão quebra as duas
  // pontas: parece clicável e deixa de identificar.
  warning: '#E8CD5E',
  danger: '#F0707E',
  blue: '#7C93F0',
  orange: '#E8CD5E',
  violet: '#A98CE8',
  green: '#5FC98F',
  pink: '#F16FA0',
  onIdentity: '#17141D',
} as const;

const IDENTIDADE_CLARA = {
  success: '#1F7A4D',
  // Mesmo afastamento do tema escuro: âmbar, longe do terracota da ação.
  warning: '#7F680A',
  danger: '#B3261E',
  blue: '#3B57C4',
  orange: '#7F680A',
  violet: '#6B48B8',
  green: '#1F7A4D',
  pink: '#B03060',
  // as cores de identidade ficam escuras no claro, então o ícone vira branco
  onIdentity: '#FFFFFF',
} as const;

/**
 * Monta a paleta de um tema a partir da cor semente.
 *
 * Trocar a cor do app é trocar o argumento daqui. A família tonal inteira —
 * superfícies, textos, contornos e a primária — é gerada e conferida contra
 * WCAG em `construirFamilia`; só a identidade das categorias é fixa.
 */
export function construirPaleta(semente: string, esquema: 'dark' | 'light'): Paleta {
  return {
    ...construirFamilia(semente, esquema),
    ...(esquema === 'dark' ? IDENTIDADE_ESCURA : IDENTIDADE_CLARA),
    esquema,
  };
}

// As duas paletas padrão, prontas: é o que as telas veem antes de as settings
// carregarem, e o que vale pra quem nunca escolheu outra cor.
export const PALETA_ESCURA: Paleta = construirPaleta(COR_DO_APP, 'dark');
export const PALETA_CLARA: Paleta = construirPaleta(COR_DO_APP, 'light');

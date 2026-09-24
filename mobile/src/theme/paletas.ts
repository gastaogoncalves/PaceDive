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
// As cores funcionais vêm da paleta definida para o projeto:
//
//   sucesso  #2DC653   erro  #E63946   marca  #FC5200
//
// No tema ESCURO elas entram como foram definidas — foi para fundo escuro que
// esse tipo de tom é desenhado, e lá elas brilham.
//
// No CLARO, não dá pra usar as mesmas: o verde #2DC653 sobre o off-white mede
// 2,14:1, ou seja, some. Então cada uma desce em luminosidade até passar,
// mantendo o matiz — é a mesma cor, escura o bastante pra ser vista. É a
// diferença entre seguir a paleta e copiar o número.
const IDENTIDADE_ESCURA = {
  success: '#2DC653',
  warning: '#E8CD5E',
  danger: '#E63946',
  blue: '#5B8DEF',
  orange: '#E8CD5E',
  violet: '#A98CE8',
  green: '#2DC653',
  pink: '#F16FA0',
  // Sobre qualquer uma delas, tinta escura: são todas claras neste tema.
  onIdentity: '#16181F',
} as const;

const IDENTIDADE_CLARA = {
  success: '#15803D',
  // O âmbar aparece em dois papéis com pisos diferentes, e por isso os dois
  // valores divergem aqui. `warning` vira TEXTO (o banner de aviso), então
  // precisa de 4,5:1 e fica escuro. `orange` só preenche fundo de ícone, cujo
  // piso é 3:1 — e no escuro obrigatório do texto ele virava aquele oliva
  // apagado. Mais claro, volta a parecer dourado.
  warning: '#8A6D0B',
  danger: '#C1121F',
  blue: '#2C4BC4',
  // O âmbar ficou só pra 'entrega' — prazo, que é parente de aviso. A academia
  // saiu dele: qualquer amarelo que alcance contraste vira mostarda, e mostarda
  // sobre cartão branco lê como terracota.
  orange: '#B8860B',
  violet: '#6B48B8',
  green: '#15803D',
  pink: '#B03060',
  // No claro elas são escuras, então o ícone por cima vira branco.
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

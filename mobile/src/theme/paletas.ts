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
  teal: string;
  violet: string;
  green: string;
  pink: string;
  /** Conteúdo desenhado sobre uma cor de identidade (ícone dentro do chip). */
  onIdentity: string;
  /** Preenchimento de gasto nos gráficos: o vermelho da paleta do dono, igual nos dois temas. */
  gasto: string;
  /** Texto sobre o vermelho de gasto (o "Excluir" da linha arrastada). */
  onGasto: string;
  /** O selo "+1" e a gota que sai da barra quando entra um lançamento (#4CAF50, escolha do dono). */
  novidade: string;
  onNovidade: string;
  /** Verde-claro da paleta do dono (#2DC653): a 3ª de 4 marcas da força da senha (forma, não texto). */
  verdeClaro: string;
  /** Fundo escurecido atrás de diálogos e folhas. */
  scrim: string;
  /** Escurecido quase opaco, pra quando o conteúdo por cima é o foco (a animação do exercício). */
  scrimForte: string;
  /** 'dark' | 'light' — pra StatusBar e componentes nativos. */
  esquema: 'dark' | 'light';
}

// Preto translúcido nos dois temas: escurecer o fundo é o que diz "isto está
// por cima", e um véu claro no tema claro não separaria nada.
const VEUS = { scrim: 'rgba(0,0,0,0.55)', scrimForte: 'rgba(0,0,0,0.8)' } as const;

// O `danger` do tema claro é escurecido (#C1121F) porque também vira TEXTO e
// precisa de 4,5:1. Barra de gráfico é forma, cujo piso é 3:1 — e ali o
// vermelho da paleta, #E63946, passa nos dois temas e é o vivo que o dono quer.
const GASTO = { gasto: '#E63946', onGasto: '#FFFFFF' } as const;

// O verde da gota/selo de lançamento novo: o #4CAF50 que o dono pediu, igual
// nos dois temas. É forma (selo), não texto corrido; o "+1" por cima é branco.
const NOVIDADE = { novidade: '#4CAF50', onNovidade: '#FFFFFF', verdeClaro: '#2DC653' } as const;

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
  teal: '#2A9D8F',
  violet: '#A98CE8',
  green: '#2DC653',
  pink: '#F16FA0',
  // Sobre qualquer uma delas, tinta escura: são todas claras neste tema.
  onIdentity: '#16181F',
} as const;

const IDENTIDADE_CLARA = {
  success: '#15803D',
  // `warning` vira TEXTO (o banner de aviso), então precisa de 4,5:1 — e
  // amarelo nenhum chega lá sem escurecer.
  warning: '#8A6D0B',
  danger: '#C1121F',
  blue: '#2C4BC4',
  // O verde-petróleo da paleta do dono, igual nos dois temas: ele já passa
  // de 3:1 sobre o fundo claro e com ícone branco por cima. Entrou no lugar
  // de um dourado que, no claro, lia como âmbar — tom que o dono rejeitou.
  teal: '#2A9D8F',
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
    ...VEUS,
    ...GASTO,
    ...NOVIDADE,
    esquema,
  };
}

// As duas paletas padrão, prontas: é o que as telas veem antes de as settings
// carregarem, e o que vale pra quem nunca escolheu outra cor.
export const PALETA_ESCURA: Paleta = construirPaleta(COR_DO_APP, 'dark');
export const PALETA_CLARA: Paleta = construirPaleta(COR_DO_APP, 'light');

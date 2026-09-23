// A paleta do app inteiro, derivada de UMA cor.
//
// Antes os 22 tons eram literais escritos à mão, e trocar a cor do app
// significava reescrever os dois temas e refazer as contas de contraste na
// mão. Medindo a paleta antiga, descobriu-se que ela já era tonal: todos os
// tons orbitavam o matiz da primária (256°–264°). Ou seja, o que existia era
// uma paleta gerada — gerada manualmente, uma vez, e congelada.
//
// Aqui ela volta a ser gerada de verdade. As tabelas guardam SATURAÇÃO e
// LUMINOSIDADE de cada papel (que é o que dá a hierarquia de superfície); o
// matiz vem da semente.
//
// O passo que não dá pra pular: L de HSL não é luminosidade percebida. Amarelo
// e azul no mesmo L têm contrastes muito diferentes, então uma tabela fixa que
// passa em WCAG no roxo pode reprovar no laranja. Por isso todo tom que carrega
// texto é CONFERIDO contra o fundo em que vai viver e empurrado até passar —
// e é isso que permite trocar a cor do app sem refazer a auditoria.

export interface Hsl {
  h: number; // 0–360
  s: number; // 0–1
  l: number; // 0–1
}

export function paraHsl(hex: string): Hsl {
  const n = hex.replace('#', '');
  const r = parseInt(n.slice(0, 2), 16) / 255;
  const g = parseInt(n.slice(2, 4), 16) / 255;
  const b = parseInt(n.slice(4, 6), 16) / 255;

  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;

  if (mx === mn) return { h: 0, s: 0, l };

  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h =
    mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;

  return { h: h * 60, s, l };
}

export function paraHex({ h, s, l }: Hsl): string {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.min(Math.max(s, 0), 1);
  const ll = Math.min(Math.max(l, 0), 1);

  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ll - c / 2;

  const [r, g, b] =
    hh < 60 ? [c, x, 0]
    : hh < 120 ? [x, c, 0]
    : hh < 180 ? [0, c, x]
    : hh < 240 ? [0, x, c]
    : hh < 300 ? [x, 0, c]
    : [c, 0, x];

  const oito = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');

  return `#${oito(r)}${oito(g)}${oito(b)}`.toUpperCase();
}

/** Luminância relativa da WCAG 2.2 — não é o L do HSL. */
export function luminancia(hex: string): number {
  const n = hex.replace('#', '');
  const canal = (i: number) => {
    const v = parseInt(n.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * canal(0) + 0.7152 * canal(2) + 0.0722 * canal(4);
}

/** Razão de contraste entre duas cores: 1 (igual) a 21 (preto no branco). */
export function contraste(a: string, b: string): number {
  const la = luminancia(a);
  const lb = luminancia(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Clareia (ou escurece) um tom até ele passar no contraste exigido.
 *
 * É o coração da coisa: em vez de afirmar que um valor passa, empurra até
 * passar e mede a cada passo. Se nem o extremo resolver, devolve o extremo —
 * branco ou preto — porque nesse ponto não existe tom melhor no matiz.
 */
export function ateContrastar(
  base: Hsl,
  fundo: string,
  minimo: number,
  direcao: 1 | -1,
): string {
  for (let i = 0; i <= 100; i++) {
    const l = base.l + direcao * i * 0.01;
    if (l < 0 || l > 1) break;
    const cor = paraHex({ ...base, l });
    if (contraste(cor, fundo) >= minimo) return cor;
  }
  return direcao > 0 ? '#FFFFFF' : '#000000';
}

/** Preto ou branco sobre a cor — o que enxergar melhor. */
export function tintaSobre(fundo: string, escuro: string, claro: string): string {
  return contraste(escuro, fundo) >= contraste(claro, fundo) ? escuro : claro;
}

// Saturação e luminosidade de cada papel, medidas da paleta que foi desenhada
// e auditada à mão. O matiz saiu porque agora vem da semente.
interface Tom {
  s: number;
  l: number;
}

export const TONS_ESCUROS: Record<string, Tom> = {
  surface: { s: 0.171, l: 0.08 },
  surfaceLow: { s: 0.193, l: 0.112 },
  surfaceContainer: { s: 0.194, l: 0.141 },
  surfaceHigh: { s: 0.205, l: 0.173 },
  surfaceHighest: { s: 0.189, l: 0.208 },
  onSurface: { s: 0.217, l: 0.955 },
  onSurfaceVariant: { s: 0.141, l: 0.722 },
  onSurfaceMuted: { s: 0.11, l: 0.625 },
  outline: { s: 0.109, l: 0.516 },
  outlineVariant: { s: 0.152, l: 0.245 },
  // Claro o bastante pra ser cor de ação sobre fundo escuro sem ofuscar, e
  // saturado o bastante pra continuar sendo LARANJA e não pêssego.
  primary: { s: 0.85, l: 0.66 },
  primaryContainer: { s: 0.323, l: 0.255 },
  onPrimaryContainer: { s: 0.857, l: 0.89 },
};

export const TONS_CLAROS: Record<string, Tom> = {
  surface: { s: 0.714, l: 0.986 },
  surfaceLow: { s: 0.364, l: 0.957 },
  surfaceContainer: { s: 0.333, l: 0.935 },
  surfaceHigh: { s: 0.292, l: 0.906 },
  surfaceHighest: { s: 0.292, l: 0.873 },
  onSurface: { s: 0.153, l: 0.116 },
  onSurfaceVariant: { s: 0.113, l: 0.296 },
  onSurfaceMuted: { s: 0.101, l: 0.371 },
  outline: { s: 0.087, l: 0.494 },
  outlineVariant: { s: 0.204, l: 0.808 },
  // No claro a primária é obrigatoriamente ESCURA, e isso não é escolha: cor
  // quente só alcança 4,5:1 sobre um fundo quase branco lá embaixo na
  // luminosidade. Laranja escuro é laranja queimado.
  //
  // A saturação, porém, tem que ser ALTA justamente aqui. Escurecer laranja
  // com pouca saturação dá barro — foi o que saiu com o valor herdado do roxo
  // (0.441, que virava #895635). Com 0.75 o mesmo tom fica terracota, que
  // ainda se lê como a cor da marca.
  primary: { s: 0.75, l: 0.38 },
  primaryContainer: { s: 0.795, l: 0.924 },
  onPrimaryContainer: { s: 0.664, l: 0.21 },
};

/** Piso da WCAG 2.2: texto 4.5:1, elemento não-textual 3:1. */
export const MINIMO_TEXTO = 4.5;
export const MINIMO_OBJETO = 3;

export interface FamiliaDeCor {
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
}

/**
 * Monta a família de tons a partir da semente.
 *
 * `escuro` não é o claro invertido: as duas tabelas foram medidas cada uma no
 * seu fundo, e o sentido da correção muda junto — no tema escuro texto ganha
 * contraste CLAREANDO, no claro escurecendo.
 */
export function construirFamilia(semente: string, esquema: 'dark' | 'light'): FamiliaDeCor {
  const { h, s: satSemente } = paraHsl(semente);
  const escuro = esquema === 'dark';
  const tons = escuro ? TONS_ESCUROS : TONS_CLAROS;
  const paraTexto: 1 | -1 = escuro ? 1 : -1;

  const tom = (nome: string) => paraHex({ h, ...tons[nome] });

  // Superfícies primeiro: é contra elas que todo o resto é medido.
  const surface = tom('surface');
  const surfaceLow = tom('surfaceLow');
  const surfaceContainer = tom('surfaceContainer');
  const surfaceHigh = tom('surfaceHigh');
  const surfaceHighest = tom('surfaceHighest');

  // O texto é conferido contra a superfície MAIS DIFÍCIL em que pode cair —
  // a mais clara no tema escuro, a mais escura no claro. Medir só contra o
  // fundo da tela deixaria passar texto que some dentro de um card elevado.
  const piorFundo = surfaceHighest;

  const texto = (nome: string, minimo: number) =>
    ateContrastar({ h, ...tons[nome] }, piorFundo, minimo, paraTexto);

  const onSurface = texto('onSurface', MINIMO_TEXTO);
  const onSurfaceVariant = texto('onSurfaceVariant', MINIMO_TEXTO);
  const onSurfaceMuted = texto('onSurfaceMuted', MINIMO_TEXTO);
  const outline = texto('outline', MINIMO_OBJETO);
  const outlineVariant = paraHex({ h, ...tons.outlineVariant });

  // A primária parte da luminosidade tabelada e guarda a saturação da SEMENTE
  // — é ela que dá a personalidade da cor escolhida —, mas com TETO.
  //
  // O teto existe porque a luminosidade da primária é fixada pelo tema, e cor
  // escurecida com saturação cheia fica dura. Semente já dessaturada passa
  // inteira: o mínimo preserva um marrom acinzentado em vez de inventar
  // vivacidade que ninguém pediu.
  const primary = ateContrastar(
    { h, s: Math.min(satSemente, tons.primary.s), l: tons.primary.l },
    piorFundo,
    MINIMO_TEXTO,
    paraTexto,
  );

  // Sobre a primária (fundo de botão) vai tinta escura ou branca — a que
  // enxergar melhor. Não existe escolha fixa: roxo claro pede tinta escura,
  // roxo escuro pede branca.
  const onPrimary = tintaSobre(primary, paraHex({ h, s: 0.18, l: 0.1 }), '#FFFFFF');

  const primaryContainer = paraHex({ h, ...tons.primaryContainer });
  const onPrimaryContainer = ateContrastar(
    { h, ...tons.onPrimaryContainer },
    primaryContainer,
    MINIMO_TEXTO,
    paraTexto,
  );

  return {
    surface,
    surfaceLow,
    surfaceContainer,
    surfaceHigh,
    surfaceHighest,
    onSurface,
    onSurfaceVariant,
    onSurfaceMuted,
    outline,
    outlineVariant,
    primary,
    onPrimary,
    primaryContainer,
    onPrimaryContainer,
  };
}

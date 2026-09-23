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

// Saturação e luminosidade de cada papel, medidas da paleta que foi desenhada
// e auditada à mão. O matiz saiu porque agora vem da semente.
interface Tom {
  s: number;
  l: number;
}

export const TONS_ESCUROS: Record<string, Tom> = {
  surface: { s: 0.08, l: 0.07 },
  surfaceLow: { s: 0.08, l: 0.1 },
  surfaceContainer: { s: 0.07, l: 0.13 },
  surfaceHigh: { s: 0.07, l: 0.16 },
  surfaceHighest: { s: 0.06, l: 0.2 },
  onSurface: { s: 0.08, l: 0.96 },
  onSurfaceVariant: { s: 0.06, l: 0.74 },
  onSurfaceMuted: { s: 0.05, l: 0.64 },
  outline: { s: 0.05, l: 0.52 },
  outlineVariant: { s: 0.06, l: 0.24 },
  primary: { s: 0.85, l: 0.63 },
  primaryContainer: { s: 0.45, l: 0.22 },
  onPrimaryContainer: { s: 0.85, l: 0.88 },
};

// O fundo é branco e cinza claro, e o laranja aparece pouco.
//
// Esta tabela já foi de um creme alaranjado: as superfícies saíam com a
// saturação do matiz da marca, e o app inteiro ficava com cara de tingido. As
// referências (Inter, Strava) fazem o contrário — a tela é branca, os cartões
// são cinza quase branco, o texto é quase preto, e o laranja aparece em
// poucos lugares: um ícone, a linha do gráfico, a aba ativa, um número em
// destaque. A cor vale justamente por ser rara.
//
// A saturação baixíssima que sobrou (0.05) não é enfeite: um cinza com um fio
// do matiz da marca é o que diferencia um cinza escolhido de um cinza de
// sistema operacional.
export const TONS_CLAROS: Record<string, Tom> = {
  surface: { s: 0, l: 1 },
  surfaceLow: { s: 0.06, l: 0.975 },
  surfaceContainer: { s: 0.06, l: 0.962 },
  surfaceHigh: { s: 0.06, l: 0.94 },
  surfaceHighest: { s: 0.06, l: 0.915 },
  onSurface: { s: 0.1, l: 0.09 },
  onSurfaceVariant: { s: 0.06, l: 0.32 },
  onSurfaceMuted: { s: 0.05, l: 0.42 },
  outline: { s: 0.05, l: 0.55 },
  outlineVariant: { s: 0.06, l: 0.88 },
  // Vivo, e é o ponto. Ele não precisa mais escurecer até virar terracota
  // porque deixou de carregar texto pequeno — isso passou pro `primaryText`.
  primary: { s: 0.89, l: 0.48 },
  primaryContainer: { s: 0.85, l: 0.92 },
  onPrimaryContainer: { s: 0.9, l: 0.27 },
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
  /**
   * A marca quando ela é TEXTO pequeno — um link, um rótulo, um valor.
   *
   * Existe porque um tom não dá conta dos dois papéis. Elemento não-textual
   * (ícone, linha de gráfico, aba ativa, preenchimento) passa com 3:1; texto
   * pequeno exige 4,5:1. Forçar o mesmo tom a atender os dois obriga o laranja
   * a escurecer até virar terracota — que foi exatamente o que aconteceu, e o
   * que fez o app parecer tingido de barro.
   *
   * Separados, cada um vai ao seu limite: `primary` fica vivo, `primaryText`
   * fica legível, e quase nunca aparece, porque texto laranja é raro.
   */
  primaryText: string;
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
  // A primária é medida como ELEMENTO (3:1), não como texto.
  //
  // É o que a regra permite e o que as referências fazem: laranja em ícone,
  // linha de gráfico, aba ativa e preenchimento. Com o piso de texto (4,5:1)
  // ela era empurrada até o terracota, e o app perdia a cor da marca pra
  // atender um requisito que não se aplicava àquele uso.
  const tomDaMarca = { h, s: Math.min(satSemente, tons.primary.s), l: tons.primary.l };
  const primary = ateContrastar(tomDaMarca, piorFundo, MINIMO_OBJETO, paraTexto);

  // E o tom de TEXTO parte do mesmo lugar, indo até 4,5:1.
  const primaryText = ateContrastar(tomDaMarca, piorFundo, MINIMO_TEXTO, paraTexto);

  // A tinta sobre a primária é CALCULADA, e nos DOIS sentidos.
  //
  // Escolher a melhor entre preto e branco parece suficiente e não é: para
  // cores de luminosidade média nenhuma das duas alcança 4,5:1 (o melhor caso
  // dava 4,29:1) e o botão saía com texto abaixo do piso sem nada acusar.
  //
  // Tentar um sentido só também não serve — foi a segunda tentativa, e errava
  // feio: luminância não diz de que lado está a folga. O laranja #DE5F0D tem
  // luminância baixa (0,22) e mesmo assim pede tinta ESCURA, porque o laranja
  // é claro para o olho e escuro para a fórmula.
  //
  // Então caminha pros dois lados e fica com o que passa. Empatando, ganha a
  // tinta escura: é o que combina com o resto e o que as referências usam.
  const tintaEscura = ateContrastar({ h, s: 0.15, l: 0.2 }, primary, MINIMO_TEXTO, -1);
  const tintaClara = ateContrastar({ h, s: 0.15, l: 0.9 }, primary, MINIMO_TEXTO, 1);
  const onPrimary =
    contraste(tintaEscura, primary) >= MINIMO_TEXTO ? tintaEscura
    : contraste(tintaClara, primary) >= MINIMO_TEXTO ? tintaClara
    : contraste(tintaEscura, primary) >= contraste(tintaClara, primary) ? tintaEscura
    : tintaClara;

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
    primaryText,
    onPrimary,
    primaryContainer,
    onPrimaryContainer,
  };
}

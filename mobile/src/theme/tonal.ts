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

/** A mesma cor com transparência, no formato que o React Native entende. */
export function comAlfa(hex: string, alfa: number): string {
  const n = hex.replace('#', '');
  const canal = (i: number) => parseInt(n.slice(i, i + 2), 16);
  return `rgba(${canal(0)},${canal(2)},${canal(4)},${alfa})`;
}

/** Mistura duas cores #RRGGBB: t = 0 é `de`, t = 1 é `para`. */
export function misturarCores(de: string, para: string, t: number): string {
  const canais = (hex: string) => {
    const n = hex.replace('#', '');
    return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16));
  };
  const a = canais(de);
  const b = canais(para);
  const k = Math.min(1, Math.max(0, t));
  return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k)).join(',')})`;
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

/**
 * O matiz dos NEUTROS — e ele não vem da marca.
 *
 * Vinha, e era o erro: as superfícies e os textos saíam com o matiz laranja em
 * saturação baixa, e baixa saturação de laranja é BEGE. O app inteiro parecia
 * empoeirado, e os ícones de categoria pareciam marrons porque estavam sobre
 * cinzas quentes.
 *
 * Cinza frio com acento quente é o par clássico, e é o que a paleta pedida
 * descreve: o neutro escuro #2B2D42 é azulado (235°), não marrom. Separar os
 * dois matizes é o que deixa o laranja ser a única coisa quente na tela — que
 * é como ele vira destaque em vez de tingimento.
 */
const MATIZ_NEUTRO = 228;

export const TONS_ESCUROS: Record<string, Tom> = {
  surface: { s: 0.18, l: 0.08 },
  surfaceLow: { s: 0.17, l: 0.11 },
  surfaceContainer: { s: 0.16, l: 0.14 },
  surfaceHigh: { s: 0.15, l: 0.17 },
  surfaceHighest: { s: 0.14, l: 0.21 },
  onSurface: { s: 0.15, l: 0.96 },
  onSurfaceVariant: { s: 0.12, l: 0.75 },
  onSurfaceMuted: { s: 0.1, l: 0.65 },
  outline: { s: 0.08, l: 0.52 },
  outlineVariant: { s: 0.12, l: 0.25 },
  primary: { s: 0.95, l: 0.56 },
  primaryContainer: { s: 0.5, l: 0.21 },
  onPrimaryContainer: { s: 0.9, l: 0.86 },
};

// No claro, a TELA é o off-white e os CARTÕES são brancos.
//
// É o contrário do que estava aqui, e é o que as referências fazem: no Inter e
// no Strava o fundo é um cinza quase branco e o conteúdo vem em cartões
// brancos, que flutuam por serem MAIS claros que a página. Antes a página era
// branca e os cartões cinza, o que achata tudo — o cartão parecia um buraco.
export const TONS_CLAROS: Record<string, Tom> = {
  surface: { s: 0.17, l: 0.98 },
  surfaceLow: { s: 0, l: 1 },
  surfaceContainer: { s: 0, l: 1 },
  surfaceHigh: { s: 0.14, l: 0.955 },
  surfaceHighest: { s: 0.13, l: 0.92 },
  onSurface: { s: 0.21, l: 0.21 },
  onSurfaceVariant: { s: 0.15, l: 0.35 },
  onSurfaceMuted: { s: 0.12, l: 0.45 },
  outline: { s: 0.1, l: 0.6 },
  outlineVariant: { s: 0.12, l: 0.9 },
  // Saturação cheia e a luminosidade exata da cor pedida: é o #FC5200, sem
  // correção. Ele passa em 3:1 sobre a tela — o piso que vale pra ele — e só
  // não passa em 4,5:1, que é o piso de TEXTO e não se aplica a acento.
  primary: { s: 1, l: 0.49 },
  primaryContainer: { s: 1, l: 0.92 },
  onPrimaryContainer: { s: 1, l: 0.27 },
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

  // Neutros no matiz frio; marca no matiz da semente.
  const tom = (nome: string) => paraHex({ h: MATIZ_NEUTRO, ...tons[nome] });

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
    ateContrastar({ h: MATIZ_NEUTRO, ...tons[nome] }, piorFundo, minimo, paraTexto);

  const onSurface = texto('onSurface', MINIMO_TEXTO);
  const onSurfaceVariant = texto('onSurfaceVariant', MINIMO_TEXTO);
  const onSurfaceMuted = texto('onSurfaceMuted', MINIMO_TEXTO);
  const outline = texto('outline', MINIMO_OBJETO);
  const outlineVariant = paraHex({ h: MATIZ_NEUTRO, ...tons.outlineVariant });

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

  // A marca é medida contra a TELA, não contra a superfície mais extrema.
  //
  // Acento vive na página e nos cartões — ícone, linha de gráfico, aba ativa.
  // Cobrar 3:1 contra a superfície mais alta (a folha de modal) escurecia a
  // cor por causa de um fundo onde ela quase não aparece, e foi assim que o
  // laranja vivo virou terracota duas vezes.
  //
  // A correção roda contra os TRÊS fundos em que o acento vive, em sequência.
  // Qual deles é o mais difícil depende do tema — no claro é a página, que é
  // off-white e portanto mais escura que o cartão branco; no escuro é o
  // cartão, que é mais claro que a página. Em vez de escolher um e errar
  // metade das vezes, passa por todos: cada passo só empurra no sentido
  // seguro, então no fim os três estão atendidos.
  const primary = [surface, surfaceLow, surfaceContainer].reduce(
    (cor, fundo) => ateContrastar(paraHsl(cor), fundo, MINIMO_OBJETO, paraTexto),
    paraHex(tomDaMarca),
  );

  // E o tom de TEXTO parte do mesmo lugar, indo até 4,5:1.
  const primaryText = ateContrastar(tomDaMarca, piorFundo, MINIMO_TEXTO, paraTexto);

  // A tinta sobre a primária.
  //
  // No tema CLARO é BRANCA, por decisão de projeto: é o que as referências
  // fazem (Inter e Strava põem texto branco sobre o laranja) e é o que dá ao
  // bloco laranja o peso de bloco. Mede 3,36:1 — acima do piso de 3:1 que vale
  // para texto GRANDE e elemento, abaixo do piso de 4,5:1 do texto pequeno.
  // Está escrito aqui porque é uma escolha, não um descuido: o rótulo de botão
  // deste app tem 15px, então ele fica na faixa que a regra cobraria 4,5.
  //
  // Nos demais casos a tinta é CALCULADA, e nos dois sentidos. Escolher a
  // melhor entre preto e branco parece suficiente e não é: para cores de
  // luminosidade média nenhuma das duas alcança 4,5:1 (o melhor caso dava
  // 4,29:1). Tentar um sentido só também erra, porque luminância não diz de
  // que lado está a folga — o laranja prova: luminância 0,22, e mesmo assim
  // pedia tinta escura.
  const tintaEscura = ateContrastar({ h, s: 0.15, l: 0.2 }, primary, MINIMO_TEXTO, -1);
  const tintaClara = ateContrastar({ h, s: 0.15, l: 0.9 }, primary, MINIMO_TEXTO, 1);
  const onPrimary =
    !escuro && contraste('#FFFFFF', primary) >= MINIMO_OBJETO ? '#FFFFFF'
    : contraste(tintaEscura, primary) >= MINIMO_TEXTO ? tintaEscura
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

// Geometria dos gráficos: escala do eixo, formato de número e traçado.
//
// Fica FORA do componente, num arquivo sem react-native, por dois motivos: é a
// parte que decide se o gráfico diz a verdade (o eixo, o teto, a linha do
// zero), e é a única que dá pra testar sozinha. Enquanto morava dentro do
// .tsx, nenhum teste conseguia importá-la sem arrastar o React Native junto.

/** Espaço reservado dentro do desenho, em pixels. */
export const EIXO_LARGURA = 40; // faixa dos números do eixo Y
export const TOPO = 34; // espaço da bolha de valor
export const RODAPE = 24; // espaço dos rótulos de baixo
export const FONTE_EIXO = 10;

/**
 * Escala com valores "redondos" no eixo.
 *
 * Dividir o maior valor por 4 daria marcas como 137, 274, 411 — tecnicamente
 * corretas e ilegíveis. O olho compara contra números redondos, então a escala
 * sobe até o próximo 1, 2 ou 5 vezes potência de dez.
 */
export function escala(valores: number[], altura: number) {
  const maior = Math.max(...valores, 0);
  // O piso desce abaixo de zero quando há valor negativo: mês no vermelho
  // desenhado numa escala que começa em zero sairia da área e viraria mês sem
  // dado nenhum.
  const menor = Math.min(...valores, 0);
  const faixa = maior - menor;
  const alvoDeMarcas = 4;

  let passo = 1;
  if (faixa > 0) {
    const cru = faixa / alvoDeMarcas;
    const potencia = Math.pow(10, Math.floor(Math.log10(cru)));
    const normalizado = cru / potencia;
    const arredondado = normalizado <= 1 ? 1 : normalizado <= 2 ? 2 : normalizado <= 5 ? 5 : 10;
    passo = arredondado * potencia;
  }

  const teto = Math.max(passo * Math.ceil(maior / passo || 1), passo);
  const piso = menor < 0 ? -passo * Math.ceil(-menor / passo) : 0;
  const util = altura - TOPO - RODAPE;
  const amplitude = teto - piso || 1;

  const marcas: number[] = [];
  for (let v = piso; v <= teto + passo / 2; v += passo) marcas.push(v);

  const y = (valor: number) => TOPO + util - ((valor - piso) / amplitude) * util;

  return {
    teto,
    piso,
    marcas,
    util,
    /** valor -> coordenada y */
    y,
    /** A linha do zero: é dela que as barras crescem, não do fundo do desenho. */
    base: y(0),
  };
}

/** 1234 -> "1,2 mil"; 950 -> "950". Eixo com seis dígitos não cabe. */
export function curto(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.', ',')} mi`;
  if (Math.abs(n) >= 1000) {
    const mil = n / 1000;
    return `${(mil >= 10 ? Math.round(mil) : Number(mil.toFixed(1))).toString().replace('.', ',')} mil`;
  }
  return String(Math.round(n));
}

/** "R$ 1,2 mil" — o que cabe dentro de uma bolha. */
export function moedaCurta(n: number): string {
  return `R$ ${curto(n)}`;
}

/**
 * Curva suave por Catmull-Rom convertida em Bézier.
 *
 * Ligar os pontos com retas faria o gráfico parecer serrote e sugerir precisão
 * que o dado não tem — entre o dia 3 e o dia 8 não existe medição, e a reta
 * afirma que existe. A curva mostra tendência, que é o que a série é.
 */
export function caminhoSuave(pontos: { x: number; y: number }[], tensao = 0.5): string {
  if (pontos.length === 0) return '';
  if (pontos.length === 1) return `M ${pontos[0].x} ${pontos[0].y}`;

  let d = `M ${pontos[0].x} ${pontos[0].y}`;
  for (let i = 0; i < pontos.length - 1; i++) {
    const p0 = pontos[i - 1] ?? pontos[i];
    const p1 = pontos[i];
    const p2 = pontos[i + 1];
    const p3 = pontos[i + 2] ?? p2;

    const c1x = p1.x + ((p2.x - p0.x) / 6) * tensao;
    const c1y = p1.y + ((p2.y - p0.y) / 6) * tensao;
    const c2x = p2.x - ((p3.x - p1.x) / 6) * tensao;
    const c2y = p2.y - ((p3.y - p1.y) / 6) * tensao;

    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

/** Coluna com o topo arredondado e a base reta, apoiada no eixo. */
export function colunaArredondada(x: number, y: number, w: number, h: number, base: number): string {
  // Canto discreto: 3px em vez de 8.
  //
  // Coluna muito arredondada vira pílula e perde a leitura de altura, que é a
  // única coisa que uma barra faz. O canto existe pra tirar a dureza do
  // retângulo, não pra virar forma.
  const r = Math.min(w / 2, 3, Math.max(h, 0));
  const fim = base;
  if (h <= 0.5) return `M ${x} ${fim} L ${x + w} ${fim}`;
  return [
    `M ${x} ${fim}`,
    `L ${x} ${y + r}`,
    `Q ${x} ${y} ${x + r} ${y}`,
    `L ${x + w - r} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + r}`,
    `L ${x + w} ${fim}`,
    'Z',
  ].join(' ');
}

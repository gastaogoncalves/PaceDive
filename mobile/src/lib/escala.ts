// Geometria dos gráficos: escala do eixo, formato de número e traçado.
//
// Fica FORA do componente, num arquivo sem react-native, por dois motivos: é a
// parte que decide se o gráfico diz a verdade (o eixo, o teto, a linha do
// zero), e é a única que dá pra testar sozinha. Enquanto morava dentro do
// .tsx, nenhum teste conseguia importá-la sem arrastar o React Native junto.

import { MASCARA_CURTA, valoresOcultos } from './privacidade';

/** Espaço reservado dentro do desenho, em pixels. */
export const EIXO_LARGURA = 40; // faixa dos números do eixo Y
export const TOPO = 34; // espaço da bolha de valor
export const RODAPE = 24; // espaço dos rótulos de baixo
export const FONTE_EIXO = 10;
/** O número dentro do balão que aparece ao tocar num ponto. */
export const FONTE_BALAO = 11;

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
  // Com "ocultar valores" ligado, os números dos eixos e das barras somem.
  if (valoresOcultos()) return MASCARA_CURTA;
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
 * Curva suave que NÃO passa do ponto.
 *
 * Era Catmull-Rom, e ela tem um defeito que aparecia na tela: pra ficar macia,
 * a curva ultrapassa os pontos antes de fazer a volta. Quando a série sai de
 * zero e dá um salto — mês sem entrada seguido de salário —, a linha mergulhava
 * ABAIXO do zero antes de subir. Medido: 5,9px abaixo do eixo, desenhando um
 * valor negativo que não existe.
 *
 * Esta é a interpolação monótona (Fritsch–Carlson, a mesma do `curveMonotoneX`
 * do d3). Entre dois pontos a curva só vai de um ao outro, sem ultrapassar
 * nenhum dos dois — então, se os dados nunca são negativos, a linha também
 * não é. Continua suave; só perdeu o exagero.
 */
function sinal(n: number): number {
  return n > 0 ? 1 : n < 0 ? -1 : 0;
}

export function caminhoSuave(pontos: { x: number; y: number }[]): string {
  const n = pontos.length;
  if (n === 0) return '';
  if (n === 1) return `M ${pontos[0].x} ${pontos[0].y}`;

  // Inclinação de cada trecho entre dois pontos.
  const inclinacao: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pontos[i + 1].x - pontos[i].x;
    inclinacao.push(dx === 0 ? 0 : (pontos[i + 1].y - pontos[i].y) / dx);
  }

  // Tangente em cada ponto. Onde a série muda de direção (pico ou vale) ela
  // é ZERO — é isso que impede a curva de passar do pico. Nos demais, fica
  // limitada pela menor das inclinações vizinhas.
  const tangente: number[] = new Array(n).fill(0);
  tangente[0] = inclinacao[0];
  tangente[n - 1] = inclinacao[n - 2];
  for (let i = 1; i < n - 1; i++) {
    const a = inclinacao[i - 1];
    const b = inclinacao[i];
    if (sinal(a) !== sinal(b) || a === 0 || b === 0) {
      tangente[i] = 0;
      continue;
    }
    const h0 = pontos[i].x - pontos[i - 1].x;
    const h1 = pontos[i + 1].x - pontos[i].x;
    const media = (a * h1 + b * h0) / (h0 + h1);
    tangente[i] = sinal(a) * Math.min(Math.abs(a), Math.abs(b), 0.5 * Math.abs(media)) * 2;
    // O fator 2 com o teto em min(|a|,|b|) acima mantém |tangente| <= 3x a
    // inclinação do trecho, que é a condição de Fritsch–Carlson.
    tangente[i] = sinal(a) * Math.min(Math.abs(tangente[i]), 3 * Math.abs(a), 3 * Math.abs(b));
  }

  let d = `M ${pontos[0].x} ${pontos[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pontos[i];
    const p1 = pontos[i + 1];
    const terco = (p1.x - p0.x) / 3;
    d +=
      ` C ${p0.x + terco} ${p0.y + terco * tangente[i]},` +
      ` ${p1.x - terco} ${p1.y - terco * tangente[i + 1]},` +
      ` ${p1.x} ${p1.y}`;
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

/**
 * Qual fatia de uma rosca está sob um ponto — ou `null` se nenhuma.
 *
 * Pura e separada do componente porque foi aqui que moraram os "toques
 * fantasmas": o desenho decidia o toque pela área de cada círculo, e tocar no
 * buraco do meio acertava sempre a última fatia desenhada. A regra agora é
 * geométrica e testável: o ponto tem que estar no ANEL, e o ângulo a partir do
 * topo, no sentido horário, escolhe a fatia.
 */
export function fatiaNoPonto(
  x: number,
  y: number,
  centro: number,
  raio: number,
  espessura: number,
  valores: number[],
  folga = 8,
): number | null {
  const total = valores.reduce((s, v) => s + v, 0);
  if (total <= 0) return null;

  const distancia = Math.hypot(x - centro, y - centro);
  if (distancia < raio - espessura / 2 - folga || distancia > raio + espessura / 2 + folga) {
    return null;
  }

  // Do topo, no sentido horário, em fração de volta (0 a 1).
  let volta = (Math.atan2(y - centro, x - centro) + Math.PI / 2) / (2 * Math.PI);
  if (volta < 0) volta += 1;

  let soma = 0;
  for (let i = 0; i < valores.length; i++) {
    soma += valores[i] / total;
    if (volta <= soma) return i;
  }
  return valores.length - 1;
}

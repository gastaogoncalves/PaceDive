// A paleta gerada tem que provar o que a paleta escrita à mão só afirmava.
//
// Antes os 22 tons eram literais conferidos uma vez, num serão, contra WCAG.
// Agora eles são calculados — e cor calculada sem teste é cor que reprova em
// silêncio no dia em que a semente mudar. É justamente o que a semente existe
// pra permitir.
//
// Duas perguntas:
//   1. gerando com a cor de hoje, sai a paleta de hoje? (não era pra mudar nada)
//   2. gerando com QUALQUER cor, tudo continua legível?

import { construirPaleta } from '../../theme/paletas';
import { COR_DO_APP } from '../../theme/marca';
import { contraste, paraHex, paraHsl } from '../../theme/tonal';

let falhas = 0;
function ok(condicao: boolean, descricao: string, detalhe = '') {
  if (!condicao) falhas++;
  console.log(`${condicao ? 'OK  ' : 'ERRO'} ${descricao}${detalhe ? `  ${detalhe}` : ''}`);
}

// ---------------------------------------------------------------- ida e volta
console.log('--- hex <-> hsl ---');
for (const hex of ['#AE8FEC', '#F2701C', '#131118', '#FFFFFF', '#000000', '#5FC98F']) {
  const volta = paraHex(paraHsl(hex));
  ok(volta === hex.toUpperCase(), `ida e volta de ${hex}`, `-> ${volta}`);
}

// ------------------------------------------------- a paleta de hoje não mudou
const ANTIGA_ESCURA: Record<string, string> = {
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
  primaryContainer: '#3A2C56',
};

const ANTIGA_CLARA: Record<string, string> = {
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
  primary: '#6B48B8',
  primaryContainer: '#E8DCFB',
};

/** Maior diferença entre canais, de 0 a 255. */
function distancia(a: string, b: string): number {
  const canal = (h: string, i: number) => parseInt(h.replace('#', '').slice(i, i + 2), 16);
  return Math.max(
    Math.abs(canal(a, 0) - canal(b, 0)),
    Math.abs(canal(a, 2) - canal(b, 2)),
    Math.abs(canal(a, 4) - canal(b, 4)),
  );
}

console.log('\n--- com a cor de hoje, sai a paleta de hoje ---');
for (const [esquema, antiga] of [
  ['dark', ANTIGA_ESCURA],
  ['light', ANTIGA_CLARA],
] as const) {
  const nova = construirPaleta(COR_DO_APP, esquema) as unknown as Record<string, string>;
  for (const papel of Object.keys(antiga)) {
    const d = distancia(nova[papel], antiga[papel]);
    // 4/255 de folga: o caminho hex -> hsl -> hex arredonda, e o corretor de
    // contraste pode empurrar um passo de 1% de luminosidade.
    ok(d <= 4, `${esquema} ${papel}`, `${nova[papel]} vs ${antiga[papel]} (Δ${d})`);
  }
}

// ------------------------------------------- qualquer semente continua legível
console.log('\n--- qualquer cor do mundo passa em WCAG ---');

const SEMENTES = [
  '#F2701C', // o laranja da marca
  '#AE8FEC', // o roxo de hoje
  '#E53935', // vermelho
  '#FDD835', // amarelo, o caso difícil: claro demais
  '#43A047', // verde
  '#00ACC1', // ciano
  '#1E88E5', // azul
  '#8E24AA', // magenta
  '#6D4C41', // marrom dessaturado
  '#000000', // preto: sem matiz nem saturação
  '#FFFFFF', // branco
];

const SUPERFICIES = [
  'surface',
  'surfaceLow',
  'surfaceContainer',
  'surfaceHigh',
  'surfaceHighest',
] as const;

let piorTexto = Infinity;
let piorObjeto = Infinity;

for (const semente of SEMENTES) {
  for (const esquema of ['dark', 'light'] as const) {
    const p = construirPaleta(semente, esquema);
    const etiqueta = `${semente} ${esquema}`;

    for (const fundo of SUPERFICIES) {
      for (const texto of ['onSurface', 'onSurfaceVariant', 'onSurfaceMuted', 'primary'] as const) {
        const razao = contraste(p[texto], p[fundo]);
        piorTexto = Math.min(piorTexto, razao);
        ok(razao >= 4.5, `${etiqueta}: ${texto} sobre ${fundo}`, `${razao.toFixed(2)}:1`);
      }

      const contorno = contraste(p.outline, p[fundo]);
      piorObjeto = Math.min(piorObjeto, contorno);
      ok(contorno >= 3, `${etiqueta}: outline sobre ${fundo}`, `${contorno.toFixed(2)}:1`);
    }

    const sobreBotao = contraste(p.onPrimary, p.primary);
    ok(sobreBotao >= 4.5, `${etiqueta}: onPrimary sobre primary`, `${sobreBotao.toFixed(2)}:1`);

    const noContainer = contraste(p.onPrimaryContainer, p.primaryContainer);
    ok(noContainer >= 4.5, `${etiqueta}: onPrimaryContainer sobre primaryContainer`, `${noContainer.toFixed(2)}:1`);

    // A superfície mais alta tem que se distinguir da mais baixa, senão a
    // hierarquia por elevação — que é como este app separa camadas — some.
    const elevacao = contraste(p.surfaceHighest, p.surface);
    ok(elevacao >= 1.2, `${etiqueta}: surfaceHighest se distingue de surface`, `${elevacao.toFixed(2)}:1`);
  }
}

console.log(`\npior contraste de texto: ${piorTexto.toFixed(2)}:1 (piso 4.5)`);
console.log(`pior contraste de contorno: ${piorObjeto.toFixed(2)}:1 (piso 3)`);
console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

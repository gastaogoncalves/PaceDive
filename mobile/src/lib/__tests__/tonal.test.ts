// A paleta gerada tem que provar o que a paleta escrita à mão só afirmava.
//
// Antes os 22 tons eram literais conferidos uma vez, num serão, contra WCAG.
// Agora eles são calculados — e cor calculada sem teste é cor que reprova em
// silêncio no dia em que a semente mudar. É justamente o que a semente existe
// pra permitir.
//
// Duas perguntas:
//   1. gerando com QUALQUER cor, tudo continua legível?
//   2. a cor de ação continua sendo a única cor de ação, ou alguma categoria
//      chegou perto demais dela?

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

// ------------------------------------------------ a cor de ação é só uma
//
// Regra do projeto: `primary` é a ÚNICA cor de ação, e as cores de identidade
// marcam categoria. Se uma categoria chegar perto demais da ação, a bolinha
// passa a parecer botão — e foi o que quase aconteceu quando o app virou
// laranja e o laranja de categoria continuou onde estava.
console.log('\n--- categoria não se confunde com ação ---');
{
  const IDENTIDADES = ['blue', 'orange', 'violet', 'green', 'pink', 'warning', 'danger'] as const;

  for (const esquema of ['dark', 'light'] as const) {
    const p = construirPaleta(COR_DO_APP, esquema);
    const matizDaAcao = paraHsl(p.primary).h;

    for (const nome of IDENTIDADES) {
      const bruto = Math.abs(paraHsl(p[nome]).h - matizDaAcao);
      const distancia = Math.min(bruto, 360 - bruto); // o círculo fecha em 360
      ok(distancia >= 20, `${esquema}: ${nome} longe da cor de ação`, `${distancia.toFixed(0)}°`);
    }

    // O ícone desenhado DENTRO da cor de categoria é elemento não-textual.
    for (const nome of IDENTIDADES) {
      const razao = contraste(p.onIdentity, p[nome]);
      ok(razao >= 3, `${esquema}: ícone sobre ${nome}`, `${razao.toFixed(2)}:1`);
    }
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
      // `primary` NÃO entra aqui: ele é elemento não-textual (ícone, linha de
      // gráfico, aba ativa, preenchimento), e o piso dele é 3:1, conferido
      // logo abaixo. Quem carrega texto pequeno na cor da marca é o
      // `primaryText`.
      for (const texto of ['onSurface', 'onSurfaceVariant', 'onSurfaceMuted', 'primaryText'] as const) {
        const razao = contraste(p[texto], p[fundo]);
        piorTexto = Math.min(piorTexto, razao);
        ok(razao >= 4.5, `${etiqueta}: ${texto} sobre ${fundo}`, `${razao.toFixed(2)}:1`);
      }

      for (const objeto of ['outline', 'primary'] as const) {
        const razao = contraste(p[objeto], p[fundo]);
        piorObjeto = Math.min(piorObjeto, razao);
        ok(razao >= 3, `${etiqueta}: ${objeto} sobre ${fundo}`, `${razao.toFixed(2)}:1`);
      }
    }

    const sobreBotao = contraste(p.onPrimary, p.primary);
    ok(sobreBotao >= 4.5, `${etiqueta}: onPrimary sobre primary`, `${sobreBotao.toFixed(2)}:1`);

    // A cor da marca tem que continuar sendo A COR DA MARCA.
    //
    // O teste anterior só cobrava legibilidade, e legibilidade sozinha aceita
    // um laranja escurecido até virar marrom — foi o que aconteceu. Aqui a
    // saturação é o piso: se algum ajuste futuro de contraste lavar a cor, cai.
    // A comparação é com a SEMENTE, não com um piso absoluto: semente
    // acinzentada deve continuar acinzentada, e a regra é o generator não
    // LAVAR a cor que recebeu.
    const daSemente = paraHsl(semente).s;
    const viva = paraHsl(p.primary).s;
    ok(
      viva >= Math.min(daSemente, 0.85) * 0.85,
      `${etiqueta}: a primária não foi lavada`,
      `semente s=${daSemente.toFixed(2)} -> s=${viva.toFixed(2)}`,
    );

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

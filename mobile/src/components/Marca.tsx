import React from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { COR_DA_MARCA } from '../theme/marca';

// O símbolo do PaceDive: um anel aberto com o pulso atravessando.
//
// A marca anterior era a arte original, com três voltas em relevo e gradiente.
// Bonita e complexa demais: cheia de detalhe que some abaixo de 48px, que é o
// tamanho em que uma marca de app realmente vive — na gaveta de aplicativos e
// numa aba. Minimalista aqui não é estilo, é a condição pra ela funcionar
// pequena.
//
// O que ficou é o essencial do desenho original: o círculo e o pulso. A
// abertura à direita, por onde a linha sai, é o que sobrou do movimento das
// voltas — e faz o símbolo ter direção em vez de ser um emblema parado.
//
// Em SVG, e não em imagem, porque agora o desenho é geometria simples: dá pra
// reproduzir exatamente, em qualquer tamanho, e tingir se um dia precisar.

const CENTRO = 50;
const RAIO = 38.3;
const TRACO_ANEL = 8.2;
const TRACO_PULSO = 7.8;

/** Ponto na circunferência, com 0° no topo, girando no sentido horário. */
function ponto(angulo: number, raio: number): [number, number] {
  const rad = ((angulo - 90) * Math.PI) / 180;
  return [CENTRO + raio * Math.cos(rad), CENTRO + raio * Math.sin(rad)];
}

// O anel: quase uma volta inteira, com 48° de abertura à direita.
const ANEL = (() => {
  const [x1, y1] = ponto(108, RAIO);
  const [x2, y2] = ponto(420, RAIO);
  return `M ${x1} ${y1} A ${RAIO} ${RAIO} 0 1 1 ${x2} ${y2}`;
})();

// O pulso: entra pela esquerda, sobe, desce fundo e sai pela abertura.
const PULSO =
  'M 18.4 50 L 30.1 50 L 39.5 35.9 L 50 61.6 L 59.5 42.3 L 65.3 50 L 77 50';

export function Marca({ size = 64, cor = COR_DA_MARCA }: { size?: number; cor?: string }) {
  return (
    <View accessibilityRole="image" accessibilityLabel="PaceDive">
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path
          d={ANEL}
          stroke={cor}
          strokeWidth={TRACO_ANEL}
          strokeLinecap="butt"
          fill="none"
        />
        <Path
          d={PULSO}
          stroke={cor}
          strokeWidth={TRACO_PULSO}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
    </View>
  );
}

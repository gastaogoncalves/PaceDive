import React, { useMemo, useState } from 'react';
import { Image, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { Txt } from './Txt';
import { enquadrar, mapaDeCalor, metrosPorPixel, naTela, tilesDaVista, type Vista } from '../lib/mapa';
import type { Ponto } from '../lib/trajeto';
import { radius, useCores } from '../theme';
import { misturarCores } from '../theme/tonal';

// Mapa de verdade (OpenStreetMap, estilo da CARTO) com os caminhos gravados
// pelo GPS por cima. Sem SDK de mapa: os tiles são imagens lado a lado e as
// linhas um SVG desenhado UMA vez (nada quadro a quadro — lição da gota).
//
// Os caminhos viram MAPA DE CALOR (lib/mapa.ts): a rua feita mais vezes fica
// mais escura e mais grossa, e viagens pela mesma rua viram uma linha só. A
// viagem escolhida no histórico aparece por cima em laranja (é a "ativa").

export interface MarcadorNoMapa {
  ponto: Ponto;
  nome: string;
}

interface Props {
  trajetos: { id: number; pontos: Ponto[] }[];
  /** A viagem em destaque (laranja). */
  destaque?: number | null;
  /** Lugares (Casa, Faculdade…) — bolinhas neutras. */
  marcadores?: MarcadorNoMapa[];
  altura?: number;
}

const tileUrl = (escuro: boolean, z: number, x: number, y: number) =>
  `https://${'abcd'[(x + y) % 4]}.basemaps.cartocdn.com/${escuro ? 'dark_all' : 'light_all'}/${z}/${x}/${y}@2x.png`;

export function MapaDeTrajetos({ trajetos, destaque = null, marcadores = [], altura = 240 }: Props) {
  const colors = useCores();
  const [largura, setLargura] = useState(0);
  const escuro = colors.esquema === 'dark';

  const vista: Vista | null = useMemo(
    () => enquadrar([...trajetos.flatMap((t) => t.pontos), ...marcadores.map((m) => m.ponto)], largura, altura),
    [trajetos, marcadores, largura, altura],
  );

  // O raio que junta viagens: ~5 px na tela, e nunca menos de 15 m (o erro
  // normal do GPS) — assim a mesma rua não vira duas linhas paralelas.
  const calor = useMemo(
    () => (vista ? mapaDeCalor(trajetos.map((t) => t.pontos), Math.max(15, metrosPorPixel(vista) * 5)) : []),
    [vista, trajetos],
  );
  const maximo = Math.max(1, ...calor.map((c) => c.vezes));

  const pontos = (lista: Ponto[]) =>
    lista
      .map((p) => {
        const { x, y } = naTela(vista!, p);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  // Pouco feito = cinza claro; muito feito = quase preto (no escuro, o
  // contrário: do cinza ao quase branco). Cor sólida, sem transparência: a
  // emenda de duas linhas não vira bolinha mais escura.
  // (As duas pontas vêm do tema em hex; `misturarCores` devolve rgb, então
  // mistura-se uma vez só.)
  const corDe = (vezes: number) =>
    maximo === 1 ? colors.onSurfaceVariant : misturarCores(colors.outline, colors.onSurface, (vezes - 1) / (maximo - 1));
  const escolhido = trajetos.find((t) => t.id === destaque);

  return (
    <View
      style={[styles.caixa, { height: altura, backgroundColor: colors.surfaceHigh }]}
      onLayout={(e: LayoutChangeEvent) => setLargura(Math.round(e.nativeEvent.layout.width))}
      accessibilityLabel="Mapa dos caminhos feitos nesta rota"
    >
      {vista &&
        tilesDaVista(vista).map((t) => (
          <Image
            key={t.chave}
            source={{ uri: tileUrl(escuro, t.z, t.x, t.y) }}
            fadeDuration={0}
            style={{ position: 'absolute', left: t.left, top: t.top, width: t.tamanho + 0.5, height: t.tamanho + 0.5 }}
          />
        ))}
      {vista && (
        <Svg width={largura} height={altura} style={StyleSheet.absoluteFill} pointerEvents="none">
          {calor.map((c, i) => (
            <Polyline
              key={i}
              points={pontos(c.pontos)}
              fill="none"
              stroke={corDe(c.vezes)}
              strokeWidth={3 + (2.5 * (c.vezes - 1)) / Math.max(1, maximo - 1)}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {escolhido && (
            <>
              <Polyline points={pontos(escolhido.pontos)} fill="none" stroke={colors.surface} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
              <Polyline points={pontos(escolhido.pontos)} fill="none" stroke={colors.primary} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
            </>
          )}
          {marcadores.map((m) => {
            const { x, y } = naTela(vista, m.ponto);
            return <Circle key={m.nome} cx={x} cy={y} r={6} fill={colors.onSurface} stroke={colors.surface} strokeWidth={2.5} />;
          })}
        </Svg>
      )}
      {/* Crédito exigido pelos mapas (OpenStreetMap e CARTO). */}
      <View style={[styles.credito, { backgroundColor: colors.surface }]}>
        <Txt variant="tabLabel" color={colors.onSurfaceMuted}>
          © OpenStreetMap · CARTO
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  caixa: { borderRadius: radius.xl, overflow: 'hidden' },
  credito: { position: 'absolute', right: 0, bottom: 0, paddingHorizontal: 6, paddingVertical: 1, borderTopLeftRadius: 6, opacity: 0.85 },
});

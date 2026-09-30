import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Txt } from './Txt';
import { spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { SAIDA } from '../lib/movimento';

// Subabas de uma aba (pedido do dono: cada coisa no seu lugar — Academia na
// Academia, Contador no Contador). Os nomes ficam lado a lado no topo, com
// larguras iguais, e o tracinho laranja DESLIZA até a escolhida, como o da
// barra de baixo. A tela corre pro lado junto: a nova entra de onde fica o
// nome dela.
//
// Só deslocamento, sem esmaecer: no Android, esmaecer uma tela cheia de
// cartões deixa as sombras cinza no meio do caminho (o "tilt" da 2.45.3).
// Cada subaba só é montada na primeira visita e depois fica montada — voltar
// pra ela é instantâneo e não perde a rolagem.

export interface SubAba<T extends string> {
  valor: T;
  rotulo: string;
  /** Bolinha laranja no nome (ex.: o contador está rodando). */
  ponto?: boolean;
  conteudo: () => React.ReactNode;
}

const DURACAO = 360;
const TRACINHO = 24;

export function SubAbas<T extends string>({
  abas,
  pedida,
}: {
  abas: SubAba<T>[];
  /** Abre nesta (ex.: um atalho da Home). Mudou, a subaba muda. */
  pedida?: T;
}) {
  const colors = useCores();
  const s = useMemo(() => criarEstilos(colors), [colors]);
  const indiceDe = (v: T | undefined) => Math.max(0, abas.findIndex((a) => a.valor === v));

  const [ativa, setAtiva] = useState(() => indiceDe(pedida));
  const [visitadas, setVisitadas] = useState(() => new Set([indiceDe(pedida)]));
  const [largura, setLargura] = useState(0); // da barra (com as margens)
  const [larguraDaTela, setLarguraDaTela] = useState(0);
  const pos = useRef(new Animated.Value(ativa)).current;
  const estica = useRef(new Animated.Value(1)).current;

  const ir = (i: number) => {
    if (i === ativa) return;
    setVisitadas((v) => (v.has(i) ? v : new Set(v).add(i)));
    setAtiva(i);
    Animated.parallel([
      Animated.timing(pos, { toValue: i, duration: DURACAO, easing: SAIDA, useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(estica, { toValue: 2.2, duration: 140, easing: SAIDA, useNativeDriver: true }),
        Animated.timing(estica, { toValue: 1, duration: 240, easing: SAIDA, useNativeDriver: true }),
      ]),
    ]).start();
  };

  useEffect(() => {
    if (pedida !== undefined) ir(indiceDe(pedida));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedida]);

  const cada = (largura - spacing.lg * 2) / abas.length;
  const faixa = abas.map((_, i) => i);

  return (
    <View style={s.flex}>
      <View style={s.barra} accessibilityRole="tablist" onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
        {abas.map((a, i) => {
          const esta = i === ativa;
          return (
            <Pressable
              key={a.valor}
              onPress={() => ir(i)}
              style={s.opcao}
              accessibilityRole="tab"
              accessibilityState={{ selected: esta }}
              accessibilityLabel={a.rotulo}
            >
              <Txt variant="bodyMedium" color={esta ? colors.onSurface : colors.onSurfaceMuted} numberOfLines={1}>
                {a.rotulo}
              </Txt>
              {a.ponto && <View style={s.ponto} />}
            </Pressable>
          );
        })}
        {largura > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              s.tracinho,
              {
                left: cada / 2 - TRACINHO / 2,
                transform: [
                  {
                    translateX:
                      abas.length > 1
                        ? pos.interpolate({ inputRange: faixa, outputRange: faixa.map((i) => i * cada) })
                        : 0,
                  },
                  { scaleX: estica },
                ],
              },
            ]}
          />
        )}
      </View>

      <View style={s.paginas} onLayout={(e) => setLarguraDaTela(e.nativeEvent.layout.width)}>
        {abas.map((a, i) =>
          visitadas.has(i) ? (
            <Animated.View
              key={a.valor}
              pointerEvents={i === ativa ? 'auto' : 'none'}
              importantForAccessibility={i === ativa ? 'auto' : 'no-hide-descendants'}
              accessibilityElementsHidden={i !== ativa}
              style={[
                StyleSheet.absoluteFill,
                larguraDaTela > 0 && {
                  transform: [
                    {
                      translateX: pos.interpolate({
                        inputRange: [i - 1, i, i + 1],
                        outputRange: [larguraDaTela, 0, -larguraDaTela],
                        extrapolate: 'clamp',
                      }),
                    },
                  ],
                },
              ]}
            >
              {a.conteudo()}
            </Animated.View>
          ) : null,
        )}
      </View>
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: colors.surface },
    barra: {
      flexDirection: 'row',
      paddingHorizontal: spacing.lg,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.outlineVariant,
    },
    opcao: {
      flex: 1,
      minHeight: touch.min,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    ponto: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary },
    tracinho: {
      position: 'absolute',
      bottom: 0,
      marginLeft: spacing.lg,
      width: TRACINHO,
      height: 3,
      borderRadius: 2,
      backgroundColor: colors.primary,
    },
    paginas: { flex: 1, overflow: 'hidden' },
  });

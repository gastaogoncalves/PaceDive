import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Txt } from './Txt';
import { radius, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { MOLA_SUAVE } from '../lib/movimento';

// Controle segmentado: um fundo claro que DESLIZA até a opção tocada
// (440 ms, mola suave). Aprovado na prévia do dono (filtros de Tarefas).

export function Segmentado<T extends string>({
  opcoes,
  valor,
  aoMudar,
}: {
  opcoes: { valor: T; rotulo: string }[];
  valor: T;
  aoMudar: (v: T) => void;
}) {
  const colors = useCores();
  const s = useMemo(() => criarEstilos(colors), [colors]);
  const [largura, setLargura] = useState(0);
  const indice = Math.max(0, opcoes.findIndex((o) => o.valor === valor));
  const x = useRef(new Animated.Value(indice)).current;

  useEffect(() => {
    Animated.timing(x, { toValue: indice, duration: 440, easing: MOLA_SUAVE, useNativeDriver: true }).start();
  }, [indice, x]);

  const cada = largura / opcoes.length;
  return (
    <View
      style={s.caixa}
      accessibilityRole="tablist"
      onLayout={(e) => setLargura(e.nativeEvent.layout.width - PADDING * 2)}
    >
      {largura > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            s.destaque,
            {
              width: cada,
              transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, cada] }) }],
            },
          ]}
        />
      )}
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            onPress={() => aoMudar(o.valor)}
            style={s.opcao}
            accessibilityRole="tab"
            accessibilityState={{ selected: ativo }}
          >
            <Txt variant="caption" color={ativo ? colors.onSurface : colors.onSurfaceMuted} center>
              {o.rotulo}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const PADDING = 4;

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    caixa: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceHigh,
      borderRadius: radius.md,
      padding: PADDING,
    },
    destaque: {
      position: 'absolute',
      top: PADDING,
      bottom: PADDING,
      left: PADDING,
      borderRadius: radius.md - PADDING,
      backgroundColor: colors.surfaceContainer,
      elevation: 1,
      shadowColor: colors.scrimForte,
      shadowOpacity: 0.12,
      shadowRadius: 3,
      shadowOffset: { width: 0, height: 1 },
    },
    opcao: { flex: 1, minHeight: touch.dense, alignItems: 'center', justifyContent: 'center' },
  });

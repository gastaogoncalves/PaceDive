import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MOLA } from '../lib/movimento';

// O ícone do tema: o sol gira 90°, encolhe pra 0,5 e some, enquanto a lua
// entra girando (520 ms, mola) — e o contrário ao voltar pro claro. Aprovado
// na prévia do dono. Usado no botão de Personalização e na cópia dele que a
// revelação do tema desenha por cima de tudo (o dono não quer o ícone sumindo
// durante a animação).

export const TAMANHO_DO_ICONE = 24;

export function SolLua({ escuro, cor, animar = true }: { escuro: boolean; cor: string; animar?: boolean }) {
  const v = useRef(new Animated.Value(escuro ? 1 : 0)).current;
  useEffect(() => {
    if (!animar) {
      v.setValue(escuro ? 1 : 0);
      return;
    }
    Animated.timing(v, { toValue: escuro ? 1 : 0, duration: 520, easing: MOLA, useNativeDriver: true }).start();
  }, [escuro, animar, v]);

  return (
    <View style={styles.caixa}>
      <Animated.View
        style={[
          styles.icone,
          {
            opacity: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 0, 0], extrapolate: 'clamp' }),
            transform: [
              { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) },
              { scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.5] }) },
            ],
          },
        ]}
      >
        <Ionicons name="sunny-outline" size={TAMANHO_DO_ICONE} color={cor} />
      </Animated.View>
      <Animated.View
        style={[
          styles.icone,
          {
            opacity: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0, 1], extrapolate: 'clamp' }),
            transform: [
              { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] }) },
              { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) },
            ],
          },
        ]}
      >
        <Ionicons name="moon-outline" size={TAMANHO_DO_ICONE} color={cor} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  caixa: { width: TAMANHO_DO_ICONE, height: TAMANHO_DO_ICONE },
  icone: { position: 'absolute', top: 0, left: 0 },
});

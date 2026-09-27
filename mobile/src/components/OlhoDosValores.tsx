import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useCores, useTema } from '../theme';

const TAMANHO = 26;

/**
 * O olho de "ocultar valores", no canto direito do cabeçalho do Financeiro
 * (ao lado da foto), sempre à vista.
 *
 * Laranja porque é um estado LIGADO/DESLIGADO do app inteiro — cor com
 * significado. Ao esconder, o olho PISCA e um risco se desenha por cima; ao
 * mostrar, o risco recolhe e ele pisca de novo. Só transform/opacidade, no
 * thread nativo (useNativeDriver): não trava a tela no Android.
 */
export function OlhoDosValores() {
  const colors = useCores();
  const { valoresOcultos, alternarValores } = useTema();
  const piscar = useRef(new Animated.Value(1)).current;
  const risco = useRef(new Animated.Value(valoresOcultos ? 1 : 0)).current;
  const primeira = useRef(true);

  useEffect(() => {
    // Ao abrir a tela, só mostra o estado — sem animar.
    if (primeira.current) {
      primeira.current = false;
      risco.setValue(valoresOcultos ? 1 : 0);
      return;
    }
    const piscada = Animated.sequence([
      Animated.timing(piscar, { toValue: 0.1, duration: 90, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.timing(piscar, { toValue: 1, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]);
    const tracar = Animated.timing(risco, {
      toValue: valoresOcultos ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    // Esconder: pisca e depois risca. Mostrar: tira o risco e pisca.
    Animated.sequence(valoresOcultos ? [piscada, tracar] : [tracar, piscada]).start();
  }, [valoresOcultos, piscar, risco]);

  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        alternarValores();
      }}
      hitSlop={12}
      accessibilityRole="switch"
      accessibilityState={{ checked: valoresOcultos }}
      accessibilityLabel={valoresOcultos ? 'Mostrar valores' : 'Ocultar valores'}
      style={styles.alvo}
    >
      <Animated.View style={{ transform: [{ scaleY: piscar }] }}>
        <Ionicons name="eye" size={TAMANHO} color={colors.primary} />
      </Animated.View>
      {/* O risco: um traço laranja com contorno da cor do fundo, que "corta"
          o olho. Cresce do centro (scaleX de 0 a 1). */}
      <View pointerEvents="none" style={styles.centro}>
        <Animated.View
          style={[
            styles.risco,
            {
              backgroundColor: colors.primary,
              borderColor: colors.surface,
              opacity: risco,
              transform: [{ rotate: '-45deg' }, { scaleX: risco }],
            },
          ]}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  alvo: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  centro: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  risco: { width: TAMANHO + 6, height: 5, borderRadius: 3, borderWidth: 1.5 },
});

import React, { useEffect, useRef } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../theme';

// Fundo vivo da tela de login.
//
// POR QUE NÃO UM GIF: um GIF de tela cheia custa 3–8 MB no APK, fica com
// banding feio em gradiente escuro (256 cores), não acompanha o tamanho da
// tela e reinicia a cada render. Isto são três manchas de cor em movimento
// lento, desenhadas pela GPU: ~0 KB, nítido em qualquer resolução, e o loop
// é infinito sem emenda.
//
// Movimento deliberadamente lento (18–26 s por volta): dá vida sem disputar
// atenção com o formulário em cima.

const { width: W, height: H } = Dimensions.get('window');

interface ManchaProps {
  cor: string;
  tamanho: number;
  x: number;
  y: number;
  amplitude: number;
  duracao: number;
  atraso: number;
}

function Mancha({ cor, tamanho, x, y, amplitude, duracao, atraso }: ManchaProps) {
  const t = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(t, {
          toValue: 1,
          duration: duracao,
          delay: atraso,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(t, {
          toValue: 0,
          duration: duracao,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [t, duracao, atraso]);

  const translateX = t.interpolate({ inputRange: [0, 1], outputRange: [-amplitude, amplitude] });
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [amplitude * 0.6, -amplitude * 0.6] });
  const scale = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.15, 1] });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.mancha,
        {
          width: tamanho,
          height: tamanho,
          borderRadius: tamanho / 2,
          left: x,
          top: y,
          backgroundColor: cor,
          transform: [{ translateX }, { translateY }, { scale }],
        },
      ]}
    />
  );
}

export function FundoAnimado() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface }]} />

      <Mancha cor={colors.primary} tamanho={W * 1.1} x={-W * 0.35} y={H * 0.04} amplitude={44} duracao={21000} atraso={0} />
      <Mancha cor={colors.blue} tamanho={W * 0.95} x={W * 0.42} y={H * 0.3} amplitude={54} duracao={26000} atraso={1800} />
      <Mancha cor={colors.pink} tamanho={W * 0.8} x={-W * 0.12} y={H * 0.66} amplitude={38} duracao={18000} atraso={3200} />

      {/* Véu escuro por cima: segura o contraste do texto, que é o que importa
          de verdade — fundo bonito não vale perder legibilidade. */}
      <LinearGradient
        colors={['rgba(19,17,24,0.82)', 'rgba(19,17,24,0.94)', 'rgba(19,17,24,0.99)']}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  mancha: { position: 'absolute', opacity: 0.5 },
});

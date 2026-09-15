import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../theme';

// Fundo de água subindo.
//
// Três camadas, todas em `useNativeDriver` (só transform e opacity), então a
// animação roda na thread de UI e não trava nem quando o JS está ocupado
// buscando os perfis:
//
//   1. manchas de cor — profundidade, movimento rápido
//   2. bolhas — sobem do fundo ao topo, com balanço lateral (a "água")
//   3. ondas — faixas largas subindo devagar, dando a corrente
//
// Nada de GIF: além do peso e do banding, um GIF não se adapta à altura da
// tela nem tem como ter partículas com fases diferentes.

const { width: W, height: H } = Dimensions.get('window');

/** Loop de ida e volta — usado pelas manchas de cor. */
function useVaivem(duracao: number, atraso = 0) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: duracao, delay: atraso, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration: duracao, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [t, duracao, atraso]);
  return t;
}

/** Loop contínuo 0->1 — usado por tudo que sobe e reaparece embaixo. */
function useSubida(duracao: number, atraso = 0) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.timing(t, { toValue: 1, duration: duracao, delay: atraso, easing: Easing.linear, useNativeDriver: true }),
    );
    anim.start();
    return () => anim.stop();
  }, [t, duracao, atraso]);
  return t;
}

function Mancha({ cor, tamanho, x, y, amplitude, duracao, atraso }: {
  cor: string; tamanho: number; x: number; y: number; amplitude: number; duracao: number; atraso: number;
}) {
  const t = useVaivem(duracao, atraso);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.mancha,
        {
          width: tamanho, height: tamanho, borderRadius: tamanho / 2,
          left: x, top: y, backgroundColor: cor,
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-amplitude, amplitude] }) },
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [amplitude * 0.7, -amplitude * 0.7] }) },
            { scale: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.18, 1] }) },
          ],
        },
      ]}
    />
  );
}

function Bolha({ x, tamanho, duracao, atraso, balanco, opacidade }: {
  x: number; tamanho: number; duracao: number; atraso: number; balanco: number; opacidade: number;
}) {
  const t = useSubida(duracao, atraso);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.bolha,
        {
          width: tamanho, height: tamanho, borderRadius: tamanho / 2, left: x,
          transform: [
            // nasce abaixo da tela e sai por cima
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [H + tamanho, -tamanho * 2] }) },
            // balanço lateral: água não sobe em linha reta
            { translateX: t.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, balanco, 0, -balanco, 0] }) },
            { scale: t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.6, 1, 1.1] }) },
          ],
          // some nas pontas pra não "nascer" e "morrer" de repente
          opacity: t.interpolate({ inputRange: [0, 0.12, 0.85, 1], outputRange: [0, opacidade, opacidade, 0] }),
        },
      ]}
    />
  );
}

function Onda({ cor, altura, duracao, atraso, opacidade }: {
  cor: string; altura: number; duracao: number; atraso: number; opacidade: number;
}) {
  const t = useSubida(duracao, atraso);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: -W * 0.25,
        width: W * 1.5,
        height: altura,
        // elipse larga: a borda curva vira a "superfície" da água
        borderTopLeftRadius: W,
        borderTopRightRadius: W,
        backgroundColor: cor,
        opacity: opacidade,
        transform: [
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [H, -altura] }) },
          { scaleX: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.15, 1] }) },
        ],
      }}
    />
  );
}

export function FundoAnimado() {
  // sorteadas uma vez: recalcular a cada render reiniciaria a animação
  const bolhas = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        id: i,
        x: Math.random() * W,
        tamanho: 6 + Math.random() * 26,
        duracao: 5200 + Math.random() * 5200, // 5–10 s pra subir a tela
        atraso: Math.random() * 6000,
        balanco: 12 + Math.random() * 34,
        opacidade: 0.12 + Math.random() * 0.24,
      })),
    [],
  );

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface }]} />

      {/* manchas ~2,5x mais rápidas que antes */}
      <Mancha cor={colors.primary} tamanho={W * 1.1} x={-W * 0.35} y={H * 0.04} amplitude={56} duracao={8200} atraso={0} />
      <Mancha cor={colors.blue} tamanho={W * 0.95} x={W * 0.42} y={H * 0.3} amplitude={64} duracao={10400} atraso={700} />
      <Mancha cor={colors.pink} tamanho={W * 0.8} x={-W * 0.12} y={H * 0.66} amplitude={48} duracao={7200} atraso={1400} />

      {/* correnteza: ondas largas subindo devagar */}
      <Onda cor={colors.primary} altura={H * 0.5} duracao={11000} atraso={0} opacidade={0.1} />
      <Onda cor={colors.blue} altura={H * 0.42} duracao={14000} atraso={3800} opacidade={0.08} />

      {bolhas.map((b) => (
        <Bolha key={b.id} {...b} />
      ))}

      {/* véu: segura o contraste do texto por cima de tudo */}
      <LinearGradient
        colors={['rgba(19,17,24,0.78)', 'rgba(19,17,24,0.9)', 'rgba(19,17,24,0.97)']}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  mancha: { position: 'absolute', opacity: 0.5 },
  bolha: { position: 'absolute', top: 0, backgroundColor: '#AE8FEC' },
});

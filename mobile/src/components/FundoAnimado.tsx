import React, { useEffect, useRef } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { comAlfa } from '../theme/tonal';

// Água subindo — líquido de verdade, não partículas.
//
// A versão anterior tinha bolhas: círculos discretos, que o olho lê como
// "bolinhas na tela", não como água. Água é uma SUPERFÍCIE contínua. Então
// agora são faixas com topo curvo (as ondas) deslizando na horizontal em
// velocidades diferentes; a sobreposição delas faz a crista subir e descer
// sozinha, que é o que dá a leitura de líquido.
//
// O nível sobe devagar em loop, então a tela "enche" e recomeça.

const { width: W, height: H } = Dimensions.get('window');

/** Faixa de água: topo curvo, desliza na horizontal e sobe. */
function Onda({
  cor,
  opacidade,
  alturaBase,
  duracaoDeslize,
  duracaoNivel,
  atraso,
  inverte,
}: {
  cor: string;
  opacidade: number;
  alturaBase: number;
  duracaoDeslize: number;
  duracaoNivel: number;
  atraso: number;
  inverte?: boolean;
}) {
  const deslize = useRef(new Animated.Value(0)).current;
  const nivel = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const a = Animated.loop(
      Animated.timing(deslize, {
        toValue: 1,
        duration: duracaoDeslize,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    // sobe e desce: a maré, que é o movimento lento que você pediu
    const b = Animated.loop(
      Animated.sequence([
        Animated.timing(nivel, { toValue: 1, duration: duracaoNivel, delay: atraso, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(nivel, { toValue: 0, duration: duracaoNivel, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    a.start();
    b.start();
    return () => {
      a.stop();
      b.stop();
    };
  }, [deslize, nivel, duracaoDeslize, duracaoNivel, atraso]);

  // a faixa tem 2x a largura da tela: desliza 1x e volta ao início sem emenda
  const translateX = deslize.interpolate({
    inputRange: [0, 1],
    outputRange: inverte ? [-W, 0] : [0, -W],
  });
  const translateY = nivel.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -H * 0.16],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        bottom: 0,
        width: W * 2,
        height: alturaBase,
        transform: [{ translateX }, { translateY }],
      }}
    >
      {/* dois lóbulos lado a lado formam a crista que se repete */}
      {[0, 1].map((i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: i * W,
            bottom: 0,
            width: W,
            height: alturaBase,
            backgroundColor: cor,
            opacity: opacidade,
            // o raio no topo é o que curva a superfície
            borderTopLeftRadius: W * 0.55,
            borderTopRightRadius: W * 0.55,
          }}
        />
      ))}
    </Animated.View>
  );
}

export function FundoAnimado() {
  const colors = useCores();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface }]} />

      {/* três camadas em velocidades diferentes: é o descompasso entre elas
          que faz a superfície parecer viva em vez de um bloco deslizando */}
      <Onda cor={colors.primary} opacidade={0.16} alturaBase={H * 0.5} duracaoDeslize={9000} duracaoNivel={7000} atraso={0} />
      {/* Só o laranja da marca tem cor; as outras camadas são neutras —
          azul e violeta aqui não diziam nada (diretriz: cor com significado). */}
      <Onda cor={colors.outline} opacidade={0.12} alturaBase={H * 0.42} duracaoDeslize={13000} duracaoNivel={9000} atraso={900} inverte />
      <Onda cor={colors.outline} opacidade={0.08} alturaBase={H * 0.34} duracaoDeslize={17000} duracaoNivel={11000} atraso={1800} />

      {/* véu: segura o contraste do texto por cima de tudo */}
      {/* Da cor do próprio fundo do tema: eram tons fixos da paleta roxa
          antiga, e deixavam o login levemente lilás. */}
      <LinearGradient
        colors={
          (colors.esquema === 'light' ? [0.62, 0.82, 0.95] : [0.72, 0.86, 0.96]).map((a) =>
            comAlfa(colors.surface, a),
          ) as [string, string, string]
        }
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

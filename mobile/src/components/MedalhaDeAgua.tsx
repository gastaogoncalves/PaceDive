import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { SAIDA } from '../lib/movimento';
import { useCores } from '../theme';
import { comAlfa } from '../theme/tonal';

// A medalha de conquista que ENCHE DE ÁGUA até o progresso (escolha do dono
// em 06/10, versão "bolhas + ícone + aro com folga" da prévia
// previas/conquistas-agua.html): aro laranja, um espaço branco, e dentro um
// círculo com duas ondas andando de lado, bolhas subindo e o ícone da trilha
// no meio — cinza fora da água, branco dentro dela.
//
// Tudo no motor nativo (lição da gota): as ondas são um desenho fixo que
// desliza (translateX), o nível sobe com translateY, e o pedaço do ícone
// "molhado" é o ícone branco dentro de uma janela que sobe junto com a água.

interface Props {
  /** 0 a 1. */
  progresso: number;
  icone: keyof typeof Ionicons.glyphMap;
  tamanho?: number;
}

const BOLHAS = [
  { x: 0.24, r: 1.6, dur: 2600, atraso: 0 },
  { x: 0.4, r: 2.4, dur: 3200, atraso: 700 },
  { x: 0.56, r: 1.8, dur: 2400, atraso: 1300 },
  { x: 0.7, r: 2.8, dur: 3600, atraso: 400 },
  { x: 0.82, r: 1.4, dur: 2800, atraso: 1900 },
];

/** Onda com 2 comprimentos (0..2L): deslizar 1 comprimento fecha o laço. */
function caminhoDaOnda(L: number, amp: number, alto: number): string {
  const q = L / 4;
  let d = `M0 ${amp}`;
  for (let i = 0; i < 4; i++) d += ` Q${q * (2 * i + 1)} ${i % 2 === 0 ? 0 : amp * 2} ${q * (2 * i + 2)} ${amp}`;
  return `${d} V${alto} H0 Z`;
}

export function MedalhaDeAgua({ progresso, icone, tamanho = 88 }: Props) {
  const colors = useCores();
  const p = Math.max(0, Math.min(1, progresso));
  const aro = 2.5;
  const folga = tamanho * 0.07;
  const D = tamanho - 2 * (aro + folga); // o círculo da água
  const amp = D * 0.05;
  const agua = D * (0.06 + 0.94 * p); // altura da água (0% = um fio no fundo)

  // Nível: desce de "vazio" (D) até o topo da água.
  const nivel = useRef(new Animated.Value(D)).current;
  const onda = useRef(new Animated.Value(0)).current;
  const ondaTras = useRef(new Animated.Value(0)).current;
  const bolhas = useRef(BOLHAS.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    nivel.setValue(D);
    Animated.timing(nivel, { toValue: D - agua, duration: 1400, easing: SAIDA, useNativeDriver: true }).start();
  }, [D, agua, nivel]);

  useEffect(() => {
    const laco = (v: Animated.Value, dur: number) =>
      Animated.loop(Animated.timing(v, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true }));
    const animacoes = [
      laco(onda, 2600),
      laco(ondaTras, 3800),
      ...bolhas.map((b, i) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(BOLHAS[i].atraso),
            Animated.timing(b, { toValue: 1, duration: BOLHAS[i].dur, easing: Easing.in(Easing.quad), useNativeDriver: true }),
            Animated.timing(b, { toValue: 0, duration: 0, useNativeDriver: true }),
          ]),
        ),
      ),
    ];
    animacoes.forEach((a) => a.start());
    return () => animacoes.forEach((a) => a.stop());
  }, [onda, ondaTras, bolhas]);

  const frente = useMemo(() => caminhoDaOnda(D, amp, D + amp * 2), [D, amp]);
  const tras = useMemo(() => caminhoDaOnda(D, amp * 1.25, D + amp * 2.5), [D, amp]);
  const tamIcone = D * 0.36;
  const contraNivel = Animated.multiply(nivel, -1);

  const camadaDeOnda = (v: Animated.Value, d: string, cor: string, inverte: boolean) => (
    <Animated.View
      style={[
        styles.onda,
        {
          width: D * 2,
          height: D + amp * 3,
          top: -amp * (inverte ? 1.5 : 1),
          transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: inverte ? [-D, 0] : [0, -D] }) }],
        },
      ]}
    >
      <Svg width={D * 2} height={D + amp * 3}>
        <Path d={d} fill={cor} />
      </Svg>
    </Animated.View>
  );

  return (
    <View
      style={[styles.aro, { width: tamanho, height: tamanho, borderRadius: tamanho / 2, borderWidth: aro, borderColor: colors.primary, backgroundColor: colors.surface }]}
      accessibilityRole="image"
      accessibilityLabel={`${Math.round(p * 100)}% feito`}
    >
      <View style={{ width: D, height: D, borderRadius: D / 2, overflow: 'hidden', backgroundColor: colors.surface }}>
        {/* ícone "seco" (cinza), por baixo de tudo */}
        <View style={[StyleSheet.absoluteFill, styles.centro]}>
          <Ionicons name={icone} size={tamIcone} color={colors.onSurfaceMuted} />
        </View>

        {/* a água: sobe inteira com o nível */}
        <Animated.View style={[styles.cheio, { width: D, height: D * 2, transform: [{ translateY: nivel }] }]}>
          {camadaDeOnda(ondaTras, tras, comAlfa(colors.primary, 0.35), true)}
          {camadaDeOnda(onda, frente, colors.primary, false)}
          <View style={{ position: 'absolute', left: 0, right: 0, top: amp * 2, height: D * 2, backgroundColor: colors.primary }} />
          {/* bolhas: nascem no fundo e sobem até perto da superfície */}
          {bolhas.map((b, i) => {
            const r = BOLHAS[i].r * (D / 70);
            return (
              <Animated.View
                key={i}
                style={{
                  position: 'absolute',
                  left: BOLHAS[i].x * D - r,
                  top: agua - r * 2,
                  width: r * 2,
                  height: r * 2,
                  borderRadius: r,
                  backgroundColor: comAlfa(colors.onPrimary, 0.7),
                  opacity: b.interpolate({ inputRange: [0, 0.15, 0.85, 1], outputRange: [0, 0.9, 0.6, 0] }),
                  transform: [{ translateY: b.interpolate({ inputRange: [0, 1], outputRange: [0, -Math.max(0, agua - amp * 3 - r * 2)] }) }],
                }}
              />
            );
          })}
          {/* ícone "molhado" (branco): a janela sobe com a água e o ícone fica parado */}
          <View style={[styles.janela, { width: D, height: D, top: amp * 2 }]}>
            <Animated.View
              style={[styles.centro, { width: D, height: D, transform: [{ translateY: Animated.add(contraNivel, -amp * 2) }] }]}
            >
              <Ionicons name={icone} size={tamIcone} color={colors.onPrimary} />
            </Animated.View>
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  aro: { alignItems: 'center', justifyContent: 'center' },
  centro: { alignItems: 'center', justifyContent: 'center' },
  cheio: { position: 'absolute', left: 0, top: 0 },
  onda: { position: 'absolute', left: 0 },
  janela: { position: 'absolute', left: 0, overflow: 'hidden' },
});

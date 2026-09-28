import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Txt } from './Txt';
import { ALTURA_DO_SELO, alturaDaLinha, criarGota, type QuadroDaGota } from '../lib/gotaNaBarra';
import { definirGotaAtiva, ouvirLancamento } from '../data/avisoFinanceiro';
import { misturarCores } from '../theme/tonal';
import { radius, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// A gota com "+1" que sai da linha da barra de abas, em cima do Financeiro,
// quando entra um gasto ou uma entrada. A física está em lib/gotaNaBarra.ts;
// aqui é só o desenho.
//
// Em repouso este componente não desenha nada: a linha é a borda normal da
// barra, igual em todas as abas. Durante a animação a borda some (a barra lê
// `useGotaAtiva`) e a linha é redesenhada aqui, no mesmo lugar e na mesma
// cor, levantando.

const ACIMA = 72; // espaço do desenho acima da linha
const ABAS = 5;
const INDICE_DO_FINANCEIRO = 3; // Tarefas · Rotina · Home · Financeiro · Notas
const PASSO_X = 2; // um ponto do desenho a cada 2 px

export function GotaNaBarra() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { width } = useWindowDimensions();
  const cx = (width / ABAS) * (INDICE_DO_FINANCEIRO + 0.5);
  const espessura = StyleSheet.hairlineWidth;
  const Y = ACIMA + espessura / 2;

  const [quadro, setQuadro] = useState<QuadroDaGota | null>(null);
  const selo = useRef(new Animated.Value(0)).current;
  const anel = useRef(new Animated.Value(0)).current;
  const raf = useRef<number | null>(null);

  useEffect(() => {
    function mostrarSelo() {
      selo.setValue(0);
      anel.setValue(0);
      Animated.sequence([
        Animated.parallel([
          Animated.spring(selo, { toValue: 1, stiffness: 280, damping: 14, mass: 1, useNativeDriver: true }),
          Animated.timing(anel, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        ]),
        Animated.delay(700),
        Animated.timing(selo, { toValue: 0, duration: 240, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      ]).start();
    }

    return ouvirLancamento(async () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current);
      // Quem pediu menos movimento no sistema vê só o selo aparecer e sumir.
      if (await AccessibilityInfo.isReduceMotionEnabled().catch(() => false)) {
        mostrarSelo();
        return;
      }
      const avancar = criarGota();
      let antes: number | null = null;
      let seloMostrado = false;
      definirGotaAtiva(true);
      const passo = (agora: number) => {
        const q = avancar(antes === null ? 0 : agora - antes);
        antes = agora;
        if (q.selo && !seloMostrado) {
          seloMostrado = true;
          mostrarSelo();
        }
        if (q.fim) {
          setQuadro(null);
          definirGotaAtiva(false);
          raf.current = null;
          return;
        }
        setQuadro(q);
        raf.current = requestAnimationFrame(passo);
      };
      raf.current = requestAnimationFrame(passo);
    });
  }, [selo, anel]);

  // Ao sair (trocar de conta, fechar), a borda volta.
  useEffect(
    () => () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current);
      definirGotaAtiva(false);
    },
    [],
  );

  let linha = '';
  let corpo = '';
  if (quadro) {
    const pts: string[] = [];
    for (let x = 0; x <= width + PASSO_X; x += PASSO_X) {
      pts.push(`${x.toFixed(1)},${(Y - alturaDaLinha(quadro, x - cx)).toFixed(2)}`);
    }
    linha = `M${pts.join(' L')}`;
    // O corpo do sino, da cor da barra: é a barra que sobe, não só um traço.
    corpo = `${linha} L${width + PASSO_X},${Y + 2} L0,${Y + 2} Z`;
  }

  return (
    <View pointerEvents="none" style={styles.camada}>
      {/* Montado sempre (vazio em repouso): no Android, um SVG que só nasce no
          meio da animação não aparecia. */}
      <Svg width={width} height={ACIMA + 3} style={styles.desenho}>
        <Path d={corpo} fill={colors.surfaceLow} />
        <Path d={linha} stroke={colors.outlineVariant} strokeWidth={espessura} fill="none" />
      </Svg>
      {/* A gota é uma View redonda comum, como o selo — desenhada do mesmo
          jeito que já funciona no celular. */}
      {quadro && quadro.raio > 0 && (
        <View
          style={[
            styles.gota,
            {
              left: cx - quadro.raio,
              top: Y - quadro.gotaY - quadro.raio,
              width: quadro.raio * 2,
              height: quadro.raio * 2,
              backgroundColor: misturarCores(colors.outlineVariant, colors.novidade, quadro.cor),
            },
          ]}
        />
      )}
      <Animated.View
        style={[
          styles.anel,
          { left: cx - 15, opacity: anel.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 0.5, 0] }) },
          { transform: [{ scale: anel.interpolate({ inputRange: [0, 1], outputRange: [1, 2.1] }) }] },
        ]}
      />
      <Animated.View
        style={[
          styles.selo,
          { left: cx - 17, opacity: selo.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }) },
          { transform: [{ scale: selo.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }] },
        ]}
      >
        <Txt variant="caption" color={colors.onNovidade}>
          +1
        </Txt>
      </Animated.View>
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    // Presa em cima da barra: o fundo dela é a linha da barra. No Android a
    // barra de abas tem elevação 8, e elevação manda na ordem de desenho —
    // sem uma maior aqui, a barra ficava por cima da animação.
    camada: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: -ACIMA,
      height: ACIMA + 3,
      overflow: 'visible',
      zIndex: 10,
      elevation: 12,
    },
    gota: { position: 'absolute', borderRadius: radius.pill },
    desenho: { position: 'absolute', left: 0, top: 0 },
    selo: {
      position: 'absolute',
      top: ACIMA - ALTURA_DO_SELO - 11,
      width: 34,
      height: 22,
      borderRadius: radius.pill,
      backgroundColor: colors.novidade,
      alignItems: 'center',
      justifyContent: 'center',
    },
    anel: {
      position: 'absolute',
      top: ACIMA - ALTURA_DO_SELO - 10,
      width: 30,
      height: 20,
      borderRadius: radius.pill,
      borderWidth: 2,
      borderColor: colors.novidade,
      opacity: 0,
    },
  });

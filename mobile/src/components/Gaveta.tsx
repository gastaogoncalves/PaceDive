import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Txt } from './Txt';
import { spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { SAIDA, SEM_SOMBRA_CINZA } from '../lib/movimento';

// A foto do cabeçalho abre o Perfil como GAVETA lateral (pedido do dono:
// "o menu lateral é a própria foto, só que com animação"), aprovada na
// prévia:
//  - entra do lado da foto (direita), ocupa 88% da largura (820 ms, saída);
//  - o resto da tela escurece (300 ms); tocar fora fecha;
//  - os blocos entram um a um: fade + 18 px, 140 ms + 50 ms × posição.
// A tela é um "transparentModal" do RootStack; fechar (toque fora, voltar do
// Android, X) anima a saída antes de a rota sair.

const LARGURA = 0.88;
export const ABRIR_MS = 820; // 2.61.0: mais lenta (dono: "pra ver a água sofrendo o empuxo")
export const FECHAR_MS = 640;

/**
 * O que a gaveta conta pra quem está dentro dela: quando abriu, quanto anda
 * e um aviso na hora de fechar — a água das medalhas reage ao movimento.
 */
export interface MovimentoDaGavetaCtx {
  abertaEm: number;
  distancia: number;
  aoFechar: (f: () => void) => () => void;
}
export const GavetaContexto = React.createContext<MovimentoDaGavetaCtx | null>(null);

export function Gaveta({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  const colors = useCores();
  const s = useMemo(() => criarEstilos(colors), [colors]);
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const largura = Math.round(width * LARGURA);

  const painel = useRef(new Animated.Value(0)).current; // 0 = fora, 1 = aberta
  const veu = useRef(new Animated.Value(0)).current;
  const blocos = React.Children.toArray(children).filter(Boolean);
  const entradas = useRef<Animated.Value[]>([]).current;
  while (entradas.length < blocos.length) entradas.push(new Animated.Value(0));
  const fechando = useRef(false);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(painel, { toValue: 1, duration: ABRIR_MS, easing: SAIDA, useNativeDriver: true }),
      Animated.timing(veu, { toValue: 1, duration: 520, useNativeDriver: true }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Os blocos entram em cascata — inclusive os que só chegam depois de
  // carregar (antes eles ficavam invisíveis: a cascata já tinha rodado).
  const animados = useRef(0);
  const aberturaEm = useRef(Date.now());
  useEffect(() => {
    const ja = Date.now() - aberturaEm.current;
    for (let i = animados.current; i < entradas.length; i++) {
      const atraso = Math.max(0, 140 + 50 * i - ja);
      Animated.timing(entradas[i], { toValue: 1, duration: 360, delay: atraso, easing: SAIDA, useNativeDriver: true }).start();
    }
    animados.current = entradas.length;
  }, [blocos.length, entradas]);

  // Sai animando, e só depois a rota vai embora — inclusive pelo "voltar" do
  // Android, que sem isso tiraria a gaveta de uma vez.
  useEffect(
    () =>
      navigation.addListener('beforeRemove', (e) => {
        if (fechando.current) return;
        e.preventDefault();
        fechando.current = true;
        ouvintes.current.forEach((f) => f());
        Animated.parallel([
          Animated.timing(painel, { toValue: 0, duration: FECHAR_MS, easing: SAIDA, useNativeDriver: true }),
          Animated.timing(veu, { toValue: 0, duration: 480, useNativeDriver: true }),
        ]).start(() => navigation.dispatch(e.data.action));
      }),
    [navigation, painel, veu],
  );

  const fechar = useCallback(() => navigation.goBack(), [navigation]);

  const ouvintes = useRef(new Set<() => void>());
  const contexto = useMemo<MovimentoDaGavetaCtx>(
    () => ({
      abertaEm: aberturaEm.current,
      distancia: largura * 1.04,
      aoFechar: (f) => {
        ouvintes.current.add(f);
        return () => {
          ouvintes.current.delete(f);
        };
      },
    }),
    [largura],
  );

  return (
    <GavetaContexto.Provider value={contexto}>
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim, opacity: veu }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={fechar} accessibilityLabel="Fechar o perfil" />
      </Animated.View>
      <Animated.View
        style={[
          s.painel,
          {
            width: largura,
            paddingTop: insets.top,
            transform: [{ translateX: painel.interpolate({ inputRange: [0, 1], outputRange: [largura * 1.04, 0] }) }],
          },
        ]}
      >
        <View style={s.cabeca}>
          <Txt variant="title" color={colors.primary} style={{ flex: 1 }}>
            {titulo}
          </Txt>
          <Pressable onPress={fechar} style={s.fechar} accessibilityRole="button" accessibilityLabel="Fechar">
            <Ionicons name="close" size={24} color={colors.onSurfaceVariant} />
          </Pressable>
        </View>
        <ScrollView
          contentContainerStyle={[s.conteudo, { paddingBottom: insets.bottom + spacing.xl }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {blocos.map((b, i) => (
            <Animated.View
              key={i}
              {...SEM_SOMBRA_CINZA}
              style={{
                opacity: entradas[i],
                transform: [{ translateX: entradas[i].interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
              }}
            >
              {b}
            </Animated.View>
          ))}
        </ScrollView>
      </Animated.View>
    </View>
    </GavetaContexto.Provider>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    painel: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      right: 0,
      backgroundColor: colors.surface,
      elevation: 16,
      shadowColor: colors.scrimForte,
      shadowOpacity: 0.25,
      shadowRadius: 16,
      shadowOffset: { width: -4, height: 0 },
    },
    cabeca: { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.lg, paddingRight: spacing.xs, minHeight: 56 },
    fechar: { width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' },
    conteudo: { paddingHorizontal: spacing.lg, gap: spacing.md },
  });

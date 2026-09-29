import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, TurboModuleRegistry, NativeModules, View, useWindowDimensions } from 'react-native';
import { useTema } from './TemaContext';
import { PALETA_CLARA, PALETA_ESCURA } from './paletas';
import { radius } from './spacing';
import { SolLua } from '../components/SolLua';
import { ENTRA_E_SAI } from '../lib/movimento';

// A troca de tema.
//
// REVELAÇÃO DE VERDADE (aprovada pelo dono: "perfeito!!!"): o tema novo se
// espalha em círculo a partir do botão, com textos e elementos PARADOS no
// lugar — só a cor muda por onde o círculo passa (720 ms, entra e sai). O sol
// vira lua por cima de tudo, sem sumir.
//
// Como: tira uma foto da tela no tema velho (react-native-view-shot, peça
// nativa), cobre a tela com ela, troca o tema por baixo, tira a foto da tela
// nova e mostra essa segunda foto dentro de um círculo que cresce (View
// redonda com overflow hidden, escalada no motor nativo, com a foto
// contra-escalada pra ficar parada). No fim, a tela de verdade já está igual
// à foto, e a cobertura sai.
//
// Sem a peça nativa (APK antigo, site do iPhone), fica a ONDA de antes: um
// círculo da cor do tema novo cobre a tela, o tema troca por baixo e ele some.

const ABERTURA_MS = 420;
const SUMICO_MS = 260;
const REVELACAO_MS = 720;

// A raiz do app (tudo menos esta camada), pra fotografar.
let raiz: View | null = null;
export function registrarRaizDoApp(v: View | null) {
  raiz = v;
}

type CaptureRef = (v: View, o: { format: 'jpg' | 'png'; quality: number; result: 'tmpfile' }) => Promise<string>;

// O módulo JS da view-shot EXIGE a peça nativa ao ser importado; no APK sem
// ela, importar derrubaria o app. Por isso só carrega depois de conferir.
function carregarFoto(): CaptureRef | null {
  if (Platform.OS !== 'android') return null;
  try {
    const temNativo = TurboModuleRegistry.get('RNViewShot') != null || NativeModules.RNViewShot != null;
    if (!temNativo) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('react-native-view-shot') as { captureRef: CaptureRef }).captureRef;
  } catch {
    return null;
  }
}
const fotografar = carregarFoto();

// 1/s em amostras (pra contra-escalar a foto dentro do círculo no motor
// nativo, que só interpola em linha reta entre pontos).
const PASSOS = Array.from({ length: 48 }, (_, i) => Math.pow(i / 47, 2));
const ESCALA_MIN = 0.002;
const ENTRADA = PASSOS.map((p) => ESCALA_MIN + (1 - ESCALA_MIN) * p);
const INVERSO = ENTRADA.map((s) => 1 / s);

const esperarQuadro = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function TransicaoDeTema() {
  const { revelacao, cobrir, terminar } = useTema();
  const { width, height } = useWindowDimensions();

  const escala = useRef(new Animated.Value(0)).current;
  const opacidade = useRef(new Animated.Value(1)).current;
  const circulo = useRef(new Animated.Value(ENTRADA[0])).current;
  const [fotos, setFotos] = useState<{ velha: string; nova: string | null } | null>(null);
  const [novaPronta, setNovaPronta] = useState(false);
  const [modo, setModo] = useState<'onda' | 'foto' | null>(null);

  const raio = useMemo(() => {
    if (!revelacao) return 0;
    const { x, y } = revelacao;
    return Math.max(
      Math.hypot(x, y),
      Math.hypot(width - x, y),
      Math.hypot(x, height - y),
      Math.hypot(width - x, height - y),
    );
  }, [revelacao, width, height]);

  useEffect(() => {
    if (!revelacao) {
      setModo(null);
      setFotos(null);
      setNovaPronta(false);
      return;
    }
    let vivo = true;

    const onda = () => {
      setModo('onda');
      escala.setValue(0);
      opacidade.setValue(1);
      Animated.timing(escala, {
        toValue: 1,
        duration: ABERTURA_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;
        cobrir(); // a tela está toda coberta: troca o tema aqui, invisível
        Animated.timing(opacidade, {
          toValue: 0,
          duration: SUMICO_MS,
          delay: 90,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }).start(() => terminar());
      });
    };

    if (!fotografar || !raiz) {
      onda();
      return;
    }

    (async () => {
      let trocou = false;
      try {
        const opcoes = { format: 'jpg' as const, quality: 0.92, result: 'tmpfile' as const };
        const velha = await fotografar(raiz!, opcoes);
        if (!vivo) return;
        setModo('foto');
        setFotos({ velha, nova: null });
        await esperarQuadro();
        await esperarQuadro();
        cobrir(); // troca o tema por baixo da foto velha
        trocou = true;
        await esperar(140); // deixa a tela nova terminar de desenhar
        const nova = await fotografar(raiz!, opcoes);
        if (!vivo) return;
        circulo.setValue(ENTRADA[0]);
        setFotos({ velha, nova });
      } catch {
        // Falhou a foto: troca direto (sem animação) em vez de travar.
        if (!trocou) cobrir();
        terminar();
      }
    })();

    return () => {
      vivo = false;
    };
  }, [revelacao, escala, opacidade, circulo, cobrir, terminar]);

  // A foto nova carregou: o círculo cresce.
  useEffect(() => {
    if (!novaPronta) return;
    Animated.timing(circulo, {
      toValue: 1,
      duration: REVELACAO_MS,
      easing: ENTRA_E_SAI,
      useNativeDriver: true,
    }).start(() => terminar());
  }, [novaPronta, circulo, terminar]);

  if (!revelacao || !modo) return null;

  if (modo === 'onda') {
    return (
      <Animated.View style={[StyleSheet.absoluteFill, styles.palco, { opacity: opacidade }]}>
        <Animated.View
          style={{
            position: 'absolute',
            left: revelacao.x - raio,
            top: revelacao.y - raio,
            width: raio * 2,
            height: raio * 2,
            borderRadius: raio,
            backgroundColor: revelacao.cor,
            transform: [{ scale: escala }],
          }}
        />
      </Animated.View>
    );
  }

  const escuro = revelacao.tema === 'escuro';
  const antes = escuro ? PALETA_CLARA : PALETA_ESCURA;
  const depois = escuro ? PALETA_ESCURA : PALETA_CLARA;
  const b = revelacao.botao;
  const { x, y } = revelacao;

  return (
    // Segura os toques enquanto a revelação passa (dois toques seguidos
    // reiniciariam no meio).
    <View style={[StyleSheet.absoluteFill, styles.palco]}>
      {fotos && <Image source={{ uri: fotos.velha }} style={[StyleSheet.absoluteFill, { width, height }]} fadeDuration={0} />}
      {fotos?.nova && (
        <Animated.View
          style={{
            position: 'absolute',
            left: x - raio,
            top: y - raio,
            width: raio * 2,
            height: raio * 2,
            borderRadius: raio,
            overflow: 'hidden',
            transform: [{ scale: circulo }],
          }}
        >
          <Animated.Image
            source={{ uri: fotos.nova }}
            fadeDuration={0}
            onLoadEnd={() => setNovaPronta(true)}
            style={{
              position: 'absolute',
              left: -(x - raio),
              top: -(y - raio),
              width,
              height,
              // Contra-escala em volta do centro do círculo: a foto fica parada
              // enquanto o círculo cresce.
              transformOrigin: [x, y, 0],
              transform: [{ scale: circulo.interpolate({ inputRange: ENTRADA, outputRange: INVERSO }) }],
            }}
          />
        </Animated.View>
      )}
      {/* O botão por cima de tudo: o fundo dele passa pro tema novo e o sol
          vira lua, sem nunca sumir. */}
      {b && fotos && (
        <View style={[styles.botao, { left: b.x, top: b.y, width: b.largura, height: b.altura }]}>
          <View style={[StyleSheet.absoluteFill, styles.fundoBotao, { backgroundColor: antes.surfaceHigh }]} />
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              styles.fundoBotao,
              {
                backgroundColor: depois.surfaceHigh,
                opacity: circulo.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1] }),
              },
            ]}
          />
          <SolLua escuro={fotos.nova ? escuro : !escuro} cor={(fotos.nova ? depois : antes).onSurfaceVariant} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // `overflow: hidden` impede que o círculo, maior que a tela, empurre o layout.
  palco: { overflow: 'hidden', zIndex: 100, elevation: 100 },
  botao: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  fundoBotao: { borderRadius: radius.md },
});

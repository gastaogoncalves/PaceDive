import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SAIDA } from '../lib/movimento';
import { roteiroDaAgua, type Roteiro } from '../lib/aguaFisica';
import { ABRIR_MS, FECHAR_MS, GavetaContexto } from './Gaveta';
import { useCores } from '../theme';
import { comAlfa, misturarCores } from '../theme/tonal';

// A medalha de conquista que ENCHE DE ÁGUA até o progresso (escolha do dono
// em 06/10, versão "bolhas + ícone + aro com folga" da prévia
// previas/conquistas-agua.html): aro laranja, um espaço branco, e dentro um
// círculo com a água (onda de trás mais clara), bolhas subindo e o ícone da
// trilha no meio — cinza fora da água, branco dentro dela.
//
// FÍSICA (pedido do dono, 06/10, aprovada em previas/agua-recipiente.html):
// a água reage à gaveta do Perfil — abrir empurra pro lado, fechar empurra de
// novo — com reação mínima. A física (lib/aguaFisica.ts) roda uma vez por
// movimento e vira um roteiro; a água é uma fileira de FATIAS verticais, cada
// uma subindo e descendo pelo roteiro dela. Tudo no motor nativo (a lição da
// gota do +1: nada de desenhar quadro a quadro pelo JavaScript).

interface Props {
  /** 0 a 1. */
  progresso: number;
  icone: keyof typeof Ionicons.glyphMap;
  tamanho?: number;
}

const COLUNAS = 36;
const BOLHAS = [
  { x: 0.24, r: 1.6, dur: 2600, atraso: 0 },
  { x: 0.4, r: 2.4, dur: 3200, atraso: 700 },
  { x: 0.56, r: 1.8, dur: 2400, atraso: 1300 },
  { x: 0.7, r: 2.8, dur: 3600, atraso: 400 },
  { x: 0.82, r: 1.4, dur: 2800, atraso: 1900 },
];
// fases da ondinha de sempre (9 amostras de uma volta: a interpolação fica lisa)
const FASES = Array.from({ length: 9 }, (_, k) => k / 8);
const AMPLITUDE_ABRIR = 0.11;
const AMPLITUDE_FECHAR = 0.08;

export function MedalhaDeAgua({ progresso, icone, tamanho = 88 }: Props) {
  const colors = useCores();
  const gaveta = useContext(GavetaContexto);
  const p = Math.max(0, Math.min(1, progresso));
  const aro = 2.5;
  const folga = tamanho * 0.07;
  const D = tamanho - 2 * (aro + folga); // o círculo da água
  const amp = D * 0.035; // a ondinha de sempre
  const agua = D * (0.06 + 0.94 * p); // altura da água (0% = um fio no fundo)
  const largura = D / COLUNAS;

  // Nível: desce de "vazio" (D) até o topo da água.
  const nivel = useRef(new Animated.Value(D)).current;
  const onda = useRef(new Animated.Value(0)).current;
  const ondaTras = useRef(new Animated.Value(0)).current;
  const tempo = useRef(new Animated.Value(0)).current;
  const bolhas = useRef(BOLHAS.map(() => new Animated.Value(0))).current;
  const [roteiro, setRoteiro] = useState<Roteiro | null>(null);

  useEffect(() => {
    nivel.setValue(D);
    Animated.timing(nivel, { toValue: D - agua, duration: 1400, easing: SAIDA, useNativeDriver: true }).start();
  }, [D, agua, nivel]);

  // A gaveta abrindo (a medalha pode aparecer no meio do movimento: pega o resto)
  // e fechando: cada movimento vira um roteiro e toca uma vez.
  useEffect(() => {
    if (!gaveta) return;
    const tocar = (r: Roteiro) => {
      setRoteiro(r);
      tempo.setValue(0);
      Animated.timing(tempo, { toValue: 1, duration: r.duracaoMs, easing: Easing.linear, useNativeDriver: true }).start();
    };
    const desde = Date.now() - gaveta.abertaEm;
    if (desde < ABRIR_MS + 1500) {
      tocar(roteiroDaAgua({ tipo: 'abrir', distancia: gaveta.distancia, duracaoMs: ABRIR_MS }, { diametro: D, colunas: COLUNAS, amplitude: AMPLITUDE_ABRIR, desdeMs: desde }));
    }
    return gaveta.aoFechar(() =>
      tocar(roteiroDaAgua({ tipo: 'fechar', distancia: gaveta.distancia, duracaoMs: FECHAR_MS }, { diametro: D, colunas: COLUNAS, amplitude: AMPLITUDE_FECHAR, acalmarMs: 600 })),
    );
  }, [gaveta, D, tempo]);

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

  // A altura de cada fatia: nível + balanço da gaveta + ondinha de sempre.
  const fatias = useMemo(() => {
    const balanco = (i: number, escala: number): Animated.AnimatedInterpolation<number> | number =>
      roteiro && roteiro.tempos.length > 1
        ? tempo.interpolate({ inputRange: roteiro.tempos, outputRange: roteiro.alturas[i].map((h) => -h * escala) })
        : 0;
    const ondinha = (v: Animated.Value, i: number, sentido: number, a: number) =>
      v.interpolate({ inputRange: FASES, outputRange: FASES.map((f) => a * Math.sin(2 * Math.PI * (sentido * f + (i / COLUNAS) * 1.5))) });
    return Array.from({ length: COLUNAS }, (_, i) => {
      const somar = (b: Animated.AnimatedInterpolation<number> | number, o: Animated.AnimatedInterpolation<number>) =>
        typeof b === 'number' ? Animated.add(nivel, o) : Animated.add(Animated.add(nivel, b), o);
      return {
        frente: somar(balanco(i, 1), ondinha(onda, i, 1, amp)),
        tras: somar(balanco(i, 0.85), ondinha(ondaTras, i, -1, amp * 1.3)),
      };
    });
  }, [roteiro, tempo, nivel, onda, ondaTras, amp]);

  // opaca (não transparente): fatias vizinhas se sobrepõem e a transparência virava listras
  const corDeTras = misturarCores(colors.primary, colors.surface, 0.62);
  const tamIcone = D * 0.36;
  const contraNivel = Animated.multiply(nivel, -1);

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

        {/* a água de trás (mais clara, um pouco acima) e a da frente: fatias */}
        {fatias.map((f, i) => (
          <Animated.View
            key={`t${i}`}
            style={[styles.fatia, { left: i * largura, width: largura + 0.6, height: D * 2, top: -amp * 1.6, backgroundColor: corDeTras, transform: [{ translateY: f.tras }] }]}
          />
        ))}
        {fatias.map((f, i) => (
          <Animated.View
            key={`f${i}`}
            style={[styles.fatia, { left: i * largura, width: largura + 0.6, height: D * 2, top: 0, backgroundColor: colors.primary, transform: [{ translateY: f.frente }] }]}
          />
        ))}

        {/* bolhas e o ícone "molhado" sobem com o nível */}
        <Animated.View style={[styles.cheio, { width: D, height: D * 2, transform: [{ translateY: nivel }] }]} pointerEvents="none">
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
                  transform: [{ translateY: b.interpolate({ inputRange: [0, 1], outputRange: [0, -Math.max(0, agua - amp * 4 - r * 2)] }) }],
                }}
              />
            );
          })}
          {/* ícone "molhado" (branco): a janela sobe com a água e o ícone fica parado */}
          <View style={[styles.janela, { width: D, height: D, top: amp }]}>
            <Animated.View style={[styles.centro, { width: D, height: D, transform: [{ translateY: Animated.add(contraNivel, -amp) }] }]}>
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
  fatia: { position: 'absolute' },
  janela: { position: 'absolute', left: 0, overflow: 'hidden' },
});

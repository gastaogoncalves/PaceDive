import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Txt } from './Txt';
import { ALTURA_DO_SELO, alturaDaLinha, roteiroDaGota, SELO_ENTRA_MS, SELO_SAI_MS } from '../lib/gotaNaBarra';
import { ouvirAvisos, type AbaDaBarra, type AvisoNaBarra } from '../data/avisoNaBarra';
import { radius, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// A gota com "+1" que sai da linha da barra de abas, em cima da aba onde algo
// entrou (gasto, tarefa, nota…), fica ~2 s como selo e volta pra linha pelo
// mesmo caminho. Tirar algo pelo microfone mostra "−1" em vermelho. A física
// está em lib/gotaNaBarra.ts; quem avisa é data/avisoNaBarra.ts.
//
// Tudo aqui roda no MOTOR NATIVO de animação (useNativeDriver), o mesmo do
// selo. A primeira versão desenhava a linha quadro a quadro pelo JavaScript,
// e no Android do dono só o selo aparecia. Agora a animação inteira é
// calculada antes (`roteiroDaGota`) e entregue pronta: a linha vira uma
// fileira de fatias de 1 px, cada uma com o próprio sobe-e-desce, e a gota é
// uma bolinha comum que só segue o roteiro.
//
// Em repouso nada fica por cima da linha: ela é a borda normal da barra.

const ACIMA = 72; // espaço acima da linha
const ORDEM_DAS_ABAS: AbaDaBarra[] = ['Tarefas', 'Rotina', 'Home', 'Financeiro', 'Treino'];
const ALCANCE = 64; // fatias de −64 a +64 px do centro da aba
const RAIO_BASE = 8;
// A folha do "Novo gasto" desliza por cima da barra enquanto fecha: a gota
// espera ela sair da frente.
const ESPERA_MS = 450;

const ROTEIRO = roteiroDaGota();

export function GotaNaBarra() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { width } = useWindowDimensions();
  const fio = StyleSheet.hairlineWidth;

  const [rodada, setRodada] = useState(0);
  const [aviso, setAviso] = useState<AvisoNaBarra>({ aba: 'Financeiro', sinal: 1 });
  const indice = ORDEM_DAS_ABAS.indexOf(aviso.aba);
  const cx = Math.round((width / ORDEM_DAS_ABAS.length) * (indice + 0.5));
  // Entrou = verde; saiu = vermelho (o vermelho de gasto/perigo do app).
  const corDoSinal = aviso.sinal > 0 ? colors.novidade : colors.gasto;
  const t = useRef(new Animated.Value(0)).current;
  const selo = useRef(new Animated.Value(0)).current;
  const anel = useRef(new Animated.Value(0)).current;
  const esperas = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(
    () =>
      ouvirAvisos((a) => {
        esperas.current.forEach(clearTimeout);
        esperas.current = [
          setTimeout(() => {
            setAviso(a);
            setRodada((n) => n + 1);
          }, ESPERA_MS),
        ];
      }),
    [],
  );

  // Cada rodada: o roteiro inteiro no motor nativo, e o selo na hora certa.
  useEffect(() => {
    if (rodada === 0) return;
    t.setValue(0);
    selo.setValue(0);
    anel.setValue(0);
    const linha = Animated.timing(t, {
      toValue: 1,
      duration: ROTEIRO.duracao,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    linha.start(({ finished }) => {
      if (finished) setRodada(0);
    });
    // Tempos fixos, sem mola: no Android a mola não "terminava" e o selo
    // ficava preso na tela. Entra, fica ~2 s, sai — e a gota volta.
    const seloAnim = Animated.sequence([
      Animated.delay(ROTEIRO.seloEm),
      Animated.parallel([
        Animated.timing(selo, { toValue: 1, duration: SELO_ENTRA_MS, easing: Easing.out(Easing.back(1.8)), useNativeDriver: true }),
        Animated.timing(anel, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
      Animated.delay(ROTEIRO.seloSai - ROTEIRO.seloEm - SELO_ENTRA_MS),
      Animated.timing(selo, { toValue: 0, duration: SELO_SAI_MS, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
    ]);
    seloAnim.start();
    return () => {
      linha.stop();
      seloAnim.stop();
    };
  }, [rodada, t, selo, anel]);

  useEffect(() => () => esperas.current.forEach(clearTimeout), []);

  // As trajetórias: pra cada fatia da linha, onde ela está em cada amostra.
  const fatias = useMemo(() => {
    const lista: { dx: number; sobe: number[]; espessura: number[] }[] = [];
    for (let dx = -ALCANCE; dx < ALCANCE; dx += 1) {
      const sobe: number[] = [];
      const espessura: number[] = [];
      for (const q of ROTEIRO.quadros) {
        const a = alturaDaLinha(q, dx);
        const b = alturaDaLinha(q, dx + 1);
        // O meio do segmento sobe; a espessura cobre a diferença entre as
        // pontas, pra linha não virar pontilhado na subida íngreme.
        sobe.push(-(a + b) / 2);
        espessura.push((Math.abs(a - b) + fio) / fio);
      }
      lista.push({ dx, sobe, espessura });
    }
    return lista;
  }, [fio]);

  const gota = useMemo(() => {
    const q = ROTEIRO.quadros;
    return {
      sobe: q.map((x) => -x.gotaY),
      escala: q.map((x) => Math.max(0.001, x.raio / RAIO_BASE)),
      cinza: q.map((x) => (x.raio > 0 ? 1 - x.cor : 0)),
      verde: q.map((x) => (x.raio > 0 ? x.cor : 0)),
    };
  }, []);

  const entrada = ROTEIRO.tempos;
  const pelo = (saida: number[]) => t.interpolate({ inputRange: entrada, outputRange: saida, extrapolate: 'clamp' });

  return (
    <View pointerEvents="none" style={styles.camada}>
      {rodada > 0 && (
        <>
          {/* Cobre a borda da barra só no trecho que se mexe; as fatias
              desenham a linha por cima, no mesmo lugar. */}
          <View style={[styles.faixa, { left: cx - ALCANCE, width: ALCANCE * 2, height: fio + 1 }]} />
          {fatias.map((f) => (
            <Animated.View
              key={f.dx}
              style={[
                styles.fatia,
                {
                  left: cx + f.dx,
                  height: fio,
                  transform: [{ translateY: pelo(f.sobe) }, { scaleY: pelo(f.espessura) }],
                },
              ]}
            />
          ))}
          <Animated.View
            style={[
              styles.gota,
              { left: cx - RAIO_BASE, top: ACIMA + fio / 2 - RAIO_BASE, backgroundColor: colors.outlineVariant },
              { opacity: pelo(gota.cinza), transform: [{ translateY: pelo(gota.sobe) }, { scale: pelo(gota.escala) }] },
            ]}
          />
          <Animated.View
            style={[
              styles.gota,
              { left: cx - RAIO_BASE, top: ACIMA + fio / 2 - RAIO_BASE, backgroundColor: corDoSinal },
              { opacity: pelo(gota.verde), transform: [{ translateY: pelo(gota.sobe) }, { scale: pelo(gota.escala) }] },
            ]}
          />
        </>
      )}
      <Animated.View
        style={[
          styles.anel,
          { left: cx - 15, borderColor: corDoSinal, opacity: anel.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 0.5, 0] }) },
          { transform: [{ scale: anel.interpolate({ inputRange: [0, 1], outputRange: [1, 2.1] }) }] },
        ]}
      />
      <Animated.View
        style={[
          styles.selo,
          { left: cx - 17, backgroundColor: corDoSinal, opacity: selo.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }) },
          { transform: [{ scale: selo.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }] },
        ]}
      >
        <Txt variant="caption" color={colors.onNovidade}>
          {aviso.sinal > 0 ? '+1' : '−1'}
        </Txt>
      </Animated.View>
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    // Presa em cima da barra: o fundo dela é a linha da barra. No Android a
    // barra de abas tem elevação 8, e elevação manda na ordem de desenho —
    // sem uma maior aqui, a barra ficaria por cima.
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
    faixa: { position: 'absolute', top: ACIMA, backgroundColor: colors.surfaceLow },
    fatia: { position: 'absolute', top: ACIMA, width: 1, backgroundColor: colors.outlineVariant },
    gota: { position: 'absolute', width: RAIO_BASE * 2, height: RAIO_BASE * 2, borderRadius: radius.pill },
    selo: {
      position: 'absolute',
      top: ACIMA - ALTURA_DO_SELO - 11,
      width: 34,
      height: 22,
      borderRadius: radius.pill,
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
      opacity: 0,
    },
  });

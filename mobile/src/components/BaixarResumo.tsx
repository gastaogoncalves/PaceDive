import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Txt } from './Txt';
import { Chip } from './Chip';
import { Button } from './Button';
import { avisar } from './Avisos';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { exportarResumo } from '../data/api';
import { ENTRA_E_SAI, MOLA } from '../lib/movimento';

// "Baixar resumo" do Financeiro: escolhe PDF ou HTML e um anel (raio 52,
// espessura 10) enche conforme as etapas REAIS — pedir o link ao servidor,
// receber, abrir no navegador. Pronto: fica verde, dá um pulinho (1,06, mola)
// e diz "Baixado". Aprovado na prévia do dono; arquivo "financ set 26.pdf".
//
// O anel é feito de duas metades que giram (sem SVG): tudo no motor nativo —
// SVG redesenhado pelo JavaScript não aparecia no Android do dono.

const RAIO = 52;
const ESPESSURA = 10;
const LADO = (RAIO + ESPESSURA / 2) * 2;
const MES_LONGO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

type Etapa = 'escolher' | 'gerando' | 'pronto';

export function BaixarResumo({ mes, visivel, aoFechar }: { mes: string; visivel: boolean; aoFechar: () => void }) {
  const colors = useCores();
  const s = useMemo(() => criarEstilos(colors), [colors]);
  const [formato, setFormato] = useState<'pdf' | 'html'>('pdf');
  const [etapa, setEtapa] = useState<Etapa>('escolher');
  const [nome, setNome] = useState('');
  const [pct, setPct] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const progresso = useRef(new Animated.Value(0)).current;
  const pulo = useRef(new Animated.Value(1)).current;
  const atual = useRef(0);

  useEffect(() => {
    if (!visivel) {
      setEtapa('escolher');
      setErro(null);
      progresso.setValue(0);
      atual.current = 0;
      setPct(0);
    }
  }, [visivel, progresso]);

  // Anda até `alvo` em `ms`: o anel no motor nativo, e o número acompanhando
  // pela mesma curva no JavaScript (texto não anima no nativo).
  const andar = (alvo: number, ms: number) =>
    new Promise<void>((pronto) => {
      const de = atual.current;
      atual.current = alvo;
      Animated.timing(progresso, { toValue: alvo, duration: ms, easing: ENTRA_E_SAI, useNativeDriver: true }).start();
      const t0 = Date.now();
      const passo = () => {
        const t = Math.min(1, (Date.now() - t0) / ms);
        setPct(Math.round((de + (alvo - de) * ENTRA_E_SAI(t)) * 100));
        if (t < 1) requestAnimationFrame(passo);
        else pronto();
      };
      requestAnimationFrame(passo);
    });

  async function baixar() {
    setErro(null);
    setEtapa('gerando');
    const [ano, m] = mes.split('-');
    setNome(`financ ${MES_LONGO[Number(m) - 1].slice(0, 3)} ${ano.slice(2)}.${formato}`);
    try {
      // Etapa 1: pedir ao servidor (o anel vai até 35% enquanto espera).
      const [link] = await Promise.all([exportarResumo(mes, formato), andar(0.35, 700)]);
      setNome(link.nome);
      // Etapa 2: o servidor respondeu.
      await andar(0.8, 500);
      // Etapa 3: abrir no navegador, que baixa o arquivo.
      await Linking.openURL(link.url);
      await andar(1, 400);
      setEtapa('pronto');
      Animated.sequence([
        Animated.timing(pulo, { toValue: 1.06, duration: 180, easing: MOLA, useNativeDriver: true }),
        Animated.timing(pulo, { toValue: 1, duration: 240, easing: MOLA, useNativeDriver: true }),
      ]).start();
      avisar('Resumo baixado');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui gerar o resumo.');
      setEtapa('escolher');
      progresso.setValue(0);
      atual.current = 0;
      setPct(0);
    }
  }

  const cor = etapa === 'pronto' ? colors.success : colors.primary;
  const [ano, mm] = mes.split('-');

  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={aoFechar}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} onPress={aoFechar} />
      <View style={s.folha}>
        <Txt variant="title" center>
          Resumo de {MES_LONGO[Number(mm) - 1]}
        </Txt>
        {etapa === 'escolher' ? (
          <>
            <Txt variant="callout" center color={colors.onSurfaceVariant}>
              Gastos, entradas e categorias de {MES_LONGO[Number(mm) - 1]} de {ano}.
            </Txt>
            <View style={s.chips}>
              <Chip label="PDF" selected={formato === 'pdf'} onPress={() => setFormato('pdf')} />
              <Chip label="HTML" selected={formato === 'html'} onPress={() => setFormato('html')} />
            </View>
            {erro && (
              <Txt variant="caption" center color={colors.danger}>
                {erro}
              </Txt>
            )}
            <Button label="Baixar resumo" icon="download-outline" full onPress={baixar} />
          </>
        ) : (
          <>
            <Animated.View style={[s.anelCaixa, { transform: [{ scale: pulo }] }]}>
              <Anel progresso={progresso} cor={cor} trilho={colors.surfaceHigh} />
              <View style={s.meio} pointerEvents="none">
                <Txt variant="numericLarge">{pct}%</Txt>
                <Txt variant="caption" color={colors.onSurfaceMuted} center numberOfLines={2}>
                  {nome}
                </Txt>
              </View>
            </Animated.View>
            <Txt variant="subheading" center color={etapa === 'pronto' ? colors.success : colors.onSurfaceVariant}>
              {etapa === 'pronto' ? 'Baixado' : 'Gerando…'}
            </Txt>
            {etapa === 'pronto' && <Button label="Fechar" variant="secondary" full onPress={aoFechar} />}
          </>
        )}
      </View>
    </Modal>
  );
}

/**
 * Anel de progresso com duas metades girando (0–50% na direita, 50–100% na
 * esquerda). Cada metade é um meio-aro dentro de uma janela de meia largura.
 */
function Anel({ progresso, cor, trilho }: { progresso: Animated.Value; cor: string; trilho: string }) {
  const giroDireita = progresso.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '180deg', '180deg'] });
  const giroEsquerda = progresso.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '0deg', '180deg'] });
  const aro = { width: LADO, height: LADO, borderRadius: LADO / 2, borderWidth: ESPESSURA, borderColor: cor };
  return (
    <View style={{ width: LADO, height: LADO }}>
      <View style={[aro, { borderColor: trilho, position: 'absolute' }]} />
      {/* Metade direita: um meio-aro ESQUERDO que gira pra dentro dela. */}
      <View style={[anel.janela, { left: LADO / 2 }]}>
        <Animated.View style={[anel.giro, { left: -LADO / 2, transform: [{ rotate: giroDireita }] }]}>
          <View style={[anel.janela, { left: 0 }]}>
            <View style={aro} />
          </View>
        </Animated.View>
      </View>
      {/* Metade esquerda: um meio-aro DIREITO que gira pra dentro dela. */}
      <View style={[anel.janela, { left: 0 }]}>
        <Animated.View style={[anel.giro, { left: 0, transform: [{ rotate: giroEsquerda }] }]}>
          <View style={[anel.janela, { left: LADO / 2 }]}>
            <View style={[aro, { marginLeft: -LADO / 2 }]} />
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const anel = StyleSheet.create({
  janela: { position: 'absolute', top: 0, width: LADO / 2, height: LADO, overflow: 'hidden' },
  giro: { position: 'absolute', top: 0, width: LADO, height: LADO },
});

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    folha: {
      position: 'absolute',
      left: spacing.lg,
      right: spacing.lg,
      top: '24%',
      borderRadius: radius.xxl,
      padding: spacing.xl,
      gap: spacing.md,
      backgroundColor: colors.surfaceHighest,
      alignItems: 'stretch',
    },
    chips: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
    anelCaixa: { alignSelf: 'center', width: LADO, height: LADO },
    meio: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: ESPESSURA * 2 + 4 },
  });

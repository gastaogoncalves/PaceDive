import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Txt } from './Txt';
import { Chip } from './Chip';
import { spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { money, todayISO } from '../lib/date';
import { MOLA_SUAVE, SAIDA, useReduzirMovimento } from '../lib/movimento';
import type { PontoMes } from './GraficoEvolucao';

// Gastos (ou entradas) dos últimos meses, com as barras CRESCENDO de baixo
// pra cima (720 ms, mola suave, 70 ms de atraso por barra) e o total
// contando de 0 até o valor em 1,2 s. Aprovado na prévia do dono.
//
// Cor com significado: gasto é vermelho, entrada é verde (nada de rosa). O
// mês ATUAL (o que você está vendo no Financeiro) fica forte, com o valor em
// cima; os outros, claros — pedido do dono (antes era o maior mês, que não
// dizia nada de hoje). Trocar de mês faz o destaque passar de uma barra pra
// outra em 320 ms, não de uma vez. É animação grande: com "reduzir
// movimento" o gráfico já aparece pronto.

const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const ALTURA = 150;

type Serie = 'gastos' | 'entradas';

export function GraficoSeisMeses({
  dados,
  mesAtivo,
  onSelecionar,
}: {
  dados: PontoMes[];
  mesAtivo?: string;
  onSelecionar?: (mes: string) => void;
}) {
  const colors = useCores();
  const s = useMemo(() => criarEstilos(colors), [colors]);
  const reduzir = useReduzirMovimento();
  const [serie, setSerie] = useState<Serie>('gastos');
  const [rodada, setRodada] = useState(0);

  const valores = dados.map((d) => (serie === 'gastos' ? d.saidas : d.entradas));
  const maior = Math.max(1, ...valores);
  const destaque = mesAtivo ?? todayISO().slice(0, 7);
  const total = valores.reduce((a, b) => a + b, 0);
  const cor = serie === 'gastos' ? colors.gasto : colors.success;

  // Cada troca de série (e a primeira vez) faz as barras nascerem de novo.
  const escalas = useRef(dados.map(() => new Animated.Value(0))).current;
  while (escalas.length < dados.length) escalas.push(new Animated.Value(0));
  useEffect(() => {
    if (reduzir) {
      escalas.forEach((e) => e.setValue(1));
      return;
    }
    escalas.forEach((e) => e.setValue(0));
    Animated.parallel(
      escalas.map((e, i) =>
        Animated.timing(e, { toValue: 1, duration: 720, delay: 70 * i, easing: MOLA_SUAVE, useNativeDriver: true }),
      ),
    ).start();
  }, [serie, rodada, reduzir, escalas]);

  // A força de cada barra (1 = o mês em destaque) anda até o novo destaque.
  const forcas = useRef(dados.map((d) => new Animated.Value(d.mes === destaque ? 1 : 0))).current;
  while (forcas.length < dados.length) forcas.push(new Animated.Value(0));
  useEffect(() => {
    dados.forEach((d, i) => {
      const alvo = d.mes === destaque ? 1 : 0;
      if (reduzir) forcas[i].setValue(alvo);
      else Animated.timing(forcas[i], { toValue: alvo, duration: 320, easing: SAIDA, useNativeDriver: true }).start();
    });
  }, [destaque, dados, reduzir, forcas]);

  // O total conta de 0 até o valor (1,2 s, saída cúbica).
  const [contado, setContado] = useState(total);
  useEffect(() => {
    if (reduzir) {
      setContado(total);
      return;
    }
    let quadro = 0;
    const t0 = Date.now();
    const passo = () => {
      const p = Math.min(1, (Date.now() - t0) / 1200);
      setContado(total * (1 - Math.pow(1 - p, 3)));
      if (p < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [total, serie, reduzir]);

  return (
    <View style={s.caixa}>
      <View>
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          {serie === 'gastos' ? 'GASTO' : 'ENTRADA'} EM {dados.length} MESES
        </Txt>
        <Txt variant="numericLarge" numberOfLines={1} adjustsFontSizeToFit>
          {money(contado)}
        </Txt>
      </View>
      <View style={s.chips}>
        <Chip label="Gastos" selected={serie === 'gastos'} onPress={() => setSerie('gastos')} />
        <Chip label="Entradas" selected={serie === 'entradas'} onPress={() => setSerie('entradas')} />
      </View>

      <Pressable style={s.barras} onLongPress={() => setRodada((r) => r + 1)}>
        {dados.map((d, i) => {
          const fraca = d.previsto ? 0.2 : 0.38;
          const ativo = d.mes === destaque;
          return (
            <Pressable
              key={d.mes}
              style={s.coluna}
              onPress={() => onSelecionar?.(d.mes)}
              accessibilityRole="button"
              accessibilityLabel={`${MES_CURTO[Number(d.mes.slice(5, 7)) - 1]}: ${money(valores[i])}`}
            >
              {/* Sem numberOfLines: no site ele limita a largura à coluna e o
                  valor saía cortado ("R$ 2.8…"). */}
              <Animated.View style={{ opacity: forcas[i] }}>
                <Txt variant="caption" color={cor} style={s.valor}>
                  {valores[i] > 0 ? money(valores[i]) : ' '}
                </Txt>
              </Animated.View>
              <Animated.View
                style={[
                  s.barra,
                  {
                    height: Math.max(3, (valores[i] / maior) * ALTURA),
                    backgroundColor: cor,
                    opacity: forcas[i].interpolate({ inputRange: [0, 1], outputRange: [fraca, 1] }),
                    transformOrigin: 'bottom',
                    transform: [{ scaleY: escalas[i] }],
                  },
                ]}
              />
              <Txt variant="caption" color={ativo ? colors.onSurface : colors.onSurfaceMuted}>
                {MES_CURTO[Number(d.mes.slice(5, 7)) - 1]}
              </Txt>
              {/* Barrinha na cor do gráfico embaixo do mês em destaque (no
                  lugar do sublinhado do texto, pedido do dono). Toda coluna
                  reserva o espaço, pra os meses ficarem na mesma altura. */}
              <Animated.View style={[s.marca, { backgroundColor: cor, opacity: forcas[i] }]} />
            </Pressable>
          );
        })}
      </Pressable>
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    caixa: { gap: spacing.md },
    chips: { flexDirection: 'row', gap: spacing.xs },
    barras: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, height: ALTURA + 56 },
    coluna: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: spacing.xs, height: '100%' },
    barra: { width: '100%', maxWidth: 34, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 },
    // Mais largo que a coluna de propósito: o valor do mês não cabe nela.
    valor: { fontVariant: ['tabular-nums'], width: 120, textAlign: 'center' },
    marca: { width: 18, height: 4, borderRadius: 2, marginTop: 3 },
  });

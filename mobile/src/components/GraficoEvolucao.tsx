import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Txt } from './Txt';
import { colors, radius, spacing } from '../theme';
import { money } from '../lib/date';

// Barras agrupadas: entrou x saiu, por mês.
//
// Sem biblioteca de gráfico — são Views com altura proporcional. Uma lib de
// chart para RN traz SVG e ~500 KB pra desenhar dois retângulos por mês.
//
// AS CORES NÃO SÃO VERDE/VERMELHO de propósito. Verde x vermelho é a convenção
// de finanças, mas é também o par que some em deuteranopia: medi ΔE 4.8, abaixo
// até do piso. Azul x laranja dá ΔE 25,5 no mesmo teste. A polaridade fica nos
// rótulos e nas setas, que funcionam pra todo mundo.
export const COR_ENTRADA = '#6E86E8';
export const COR_SAIDA = '#CE8038';

const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export interface PontoMes {
  mes: string; // 'AAAA-MM'
  entradas: number;
  saidas: number;
  saldo: number;
}

interface Props {
  dados: PontoMes[];
  /** Mês em foco — fica destacado e é o que o toque seleciona. */
  mesAtivo?: string;
  onSelecionar?: (mes: string) => void;
}

const ALTURA = 116;

export function GraficoEvolucao({ dados, mesAtivo, onSelecionar }: Props) {
  const [tocado, setTocado] = useState<string | null>(null);

  if (dados.length === 0) return null;

  // escala comum aos dois lados: barras de séries diferentes precisam ser
  // comparáveis entre si, senão a altura engana
  const teto = Math.max(...dados.flatMap((d) => [d.entradas, d.saidas]), 1);
  const detalhe = dados.find((d) => d.mes === (tocado ?? mesAtivo)) ?? dados[dados.length - 1];

  return (
    <View>
      {/* legenda: 2 séries sempre têm legenda, pra identidade não ficar só na cor */}
      <View style={styles.legenda}>
        {[
          { cor: COR_ENTRADA, rotulo: 'Entrou' },
          { cor: COR_SAIDA, rotulo: 'Saiu' },
        ].map((s) => (
          <View key={s.rotulo} style={styles.legendaItem}>
            <View style={[styles.legendaCor, { backgroundColor: s.cor }]} />
            <Txt variant="caption" color={colors.onSurfaceVariant}>
              {s.rotulo}
            </Txt>
          </View>
        ))}
      </View>

      <View style={[styles.plot, { height: ALTURA }]}>
        {dados.map((d) => {
          const emFoco = d.mes === (tocado ?? mesAtivo);
          const mesNum = Number(d.mes.slice(5, 7)) - 1;
          return (
            <Pressable
              key={d.mes}
              style={styles.coluna}
              onPress={() => {
                setTocado(d.mes);
                onSelecionar?.(d.mes);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${MES_CURTO[mesNum]}: entrou ${money(d.entradas)}, saiu ${money(d.saidas)}`}
            >
              <View style={styles.barras}>
                <View
                  style={[
                    styles.barra,
                    {
                      height: Math.max(3, (d.entradas / teto) * (ALTURA - 24)),
                      backgroundColor: COR_ENTRADA,
                      opacity: emFoco ? 1 : 0.45,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.barra,
                    {
                      height: Math.max(3, (d.saidas / teto) * (ALTURA - 24)),
                      backgroundColor: COR_SAIDA,
                      opacity: emFoco ? 1 : 0.45,
                    },
                  ]}
                />
              </View>
              <Txt
                variant="caption"
                color={emFoco ? colors.onSurface : colors.onSurfaceMuted}
                center
              >
                {MES_CURTO[mesNum]}
              </Txt>
            </Pressable>
          );
        })}
      </View>

      {/* rótulo direto só do mês em foco, em vez de número em toda barra */}
      <View style={styles.detalhe}>
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          {MES_CURTO[Number(detalhe.mes.slice(5, 7)) - 1]}/{detalhe.mes.slice(2, 4)}
        </Txt>
        <Txt variant="caption" color={colors.onSurfaceVariant}>
          {money(detalhe.entradas)} entrou · {money(detalhe.saidas)} saiu
        </Txt>
        <Txt variant="caption" color={detalhe.saldo < 0 ? colors.danger : colors.success}>
          {detalhe.saldo < 0 ? '−' : '+'}
          {money(Math.abs(detalhe.saldo))}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legenda: { flexDirection: 'row', gap: spacing.lg, marginBottom: spacing.md },
  legendaItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  legendaCor: { width: 10, height: 10, borderRadius: 3 },
  plot: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  coluna: { flex: 1, alignItems: 'center', gap: spacing.sm },
  // 2px de folga entre as barras do mesmo mês, pra não lerem como uma só
  barras: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: ALTURA - 24 },
  barra: { width: 9, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  detalhe: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outlineVariant,
    gap: spacing.sm,
  },
});

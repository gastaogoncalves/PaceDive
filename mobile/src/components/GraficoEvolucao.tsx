import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Txt } from './Txt';
import { BarrasAgrupadas, COR_ENTRADA, COR_SAIDA, moedaCurta, type Grupo } from './graficos';
import { spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { money } from '../lib/date';

// Entrou x saiu por mês, com a linha do líquido em cima.
//
// Era desenhado com Views de altura proporcional e segmentos girados — sem
// eixo, sem grade e sem número nenhum. Dava pra ver que um mês foi maior que o
// outro e não dava pra saber quanto, porque gráfico sem escala é ilustração.
// Agora é SVG, na mesma linguagem da tela de gráfico em tela cheia: coluna com
// gradiente, grade fininha, número no eixo e o valor em foco numa bolha.
//
// AS CORES NÃO SÃO VERDE/VERMELHO de propósito. É a convenção de finanças,
// mas é o par que some em deuteranopia — medi ΔE 4.8, abaixo até do piso.
// Este par é o roxo da marca com âmbar: ΔE 24.7, e combinam com o resto do app.
export { COR_ENTRADA, COR_SAIDA } from './graficos';

const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export interface PontoMes {
  mes: string; // 'AAAA-MM'
  entradas: number;
  saidas: number;
  saldo: number;
  /** Mês que ainda não aconteceu: só conta o que se repete. */
  previsto?: boolean;
}

interface Props {
  dados: PontoMes[];
  /** Mês em foco — fica destacado e é o que o toque seleciona. */
  mesAtivo?: string;
  onSelecionar?: (mes: string) => void;
}

export function GraficoEvolucao({ dados, mesAtivo, onSelecionar }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [largura, setLargura] = useState(0);

  if (dados.length === 0) return null;

  // O mês em foco vem de fora (o mês que a tela está mostrando). Tocar numa
  // coluna troca o mês da tela inteira, então não há seleção local pra manter.
  const foco = Math.max(
    dados.findIndex((d) => d.mes === mesAtivo),
    -1,
  );
  const detalhe = dados[foco] ?? dados[dados.length - 1];

  const grupos: Grupo[] = dados.map((d) => ({
    rotulo: MES_CURTO[Number(d.mes.slice(5, 7)) - 1],
    barras: [
      { cor: COR_ENTRADA, valor: d.entradas, previsto: d.previsto },
      { cor: COR_SAIDA, valor: d.saidas, previsto: d.previsto },
    ],
  }));

  return (
    <View>
      <View style={styles.legenda}>
        {[
          { cor: COR_ENTRADA, rotulo: 'Entrou', linha: false },
          { cor: COR_SAIDA, rotulo: 'Saiu', linha: false },
          { cor: colors.onSurface, rotulo: 'Líquido', linha: true },
        ].map((s) => (
          <View key={s.rotulo} style={styles.legendaItem}>
            <View
              style={[s.linha ? styles.legendaLinha : styles.legendaCor, { backgroundColor: s.cor }]}
            />
            <Txt variant="caption" color={colors.onSurfaceVariant}>
              {s.rotulo}
            </Txt>
          </View>
        ))}
      </View>

      <View onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
        {largura > 0 && (
          <BarrasAgrupadas
            grupos={grupos}
            largura={largura}
            altura={210}
            selecionado={foco >= 0 ? foco : null}
            onSelecionar={(i) => onSelecionar?.(dados[i].mes)}
            linha={{ cor: colors.onSurface, valores: dados.map((d) => d.saldo) }}
            bolha={(i) => moedaCurta(dados[i].saldo)}
          />
        )}
      </View>

      {/* Número exato do mês em foco, embaixo: a bolha mostra o arredondado
          pra caber, e às vezes você quer os centavos. */}
      <View style={styles.detalhe}>
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          {MES_CURTO[Number(detalhe.mes.slice(5, 7)) - 1]}/{detalhe.mes.slice(2, 4)}
          {detalhe.previsto ? ' · previsão' : ''}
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

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    legenda: { flexDirection: 'row', gap: spacing.lg, marginBottom: spacing.md },
    legendaItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
    legendaCor: { width: 10, height: 10, borderRadius: 3 },
    legendaLinha: { width: 14, height: 2.5, borderRadius: 2 },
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

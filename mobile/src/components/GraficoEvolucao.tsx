import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { Txt } from './Txt';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { money } from '../lib/date';

// Barras agrupadas (entrou x saiu) + linha do líquido, por mês.
//
// Sem biblioteca de gráfico — são Views com altura proporcional, e a linha é
// feita de segmentos girados. Uma lib de chart para RN traz SVG e ~500 KB pra
// desenhar dois retângulos e uma reta por mês.
//
// AS CORES NÃO SÃO VERDE/VERMELHO de propósito. É a convenção de finanças,
// mas é o par que some em deuteranopia — medi ΔE 4.8, abaixo até do piso.
// Este par é o roxo da marca com âmbar, escurecidos pra entrar na faixa de
// luminosidade do tema escuro: ΔE 24.7, e combinam com o resto do app.
// Os 5 checks passam (luminosidade, croma, daltonismo, visão normal, contraste).
export const COR_ENTRADA = '#9B78E0';
export const COR_SAIDA = '#C77733';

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

const ALTURA = 200;
const ALTURA_ROTULO = 24;
const GAP_COLUNA = spacing.xs;
const ESPESSURA_LINHA = 2.5;

export function GraficoEvolucao({ dados, mesAtivo, onSelecionar }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [tocado, setTocado] = useState<string | null>(null);
  // A linha precisa de posições em pixels, e a largura só existe depois do
  // layout. Até lá ela não desenha — as barras já aparecem.
  const [largura, setLargura] = useState(0);

  if (dados.length === 0) return null;

  const area = ALTURA - ALTURA_ROTULO;

  // Escala única pros três valores: as séries só são comparáveis entre si se a
  // altura quiser dizer a mesma coisa nas três. O líquido pode ser negativo,
  // então a escala desce abaixo de zero quando precisa.
  const topo = Math.max(...dados.flatMap((d) => [d.entradas, d.saidas, d.saldo]), 1);
  const base = Math.min(0, ...dados.map((d) => d.saldo));
  const amplitude = topo - base || 1;
  const alturaDe = (v: number) => (area * (v - base)) / amplitude;
  const zero = alturaDe(0);

  const detalhe = dados.find((d) => d.mes === (tocado ?? mesAtivo)) ?? dados[dados.length - 1];

  // Centro de cada coluna, pra linha e pro pontilhado caírem no lugar certo.
  const larguraColuna = largura
    ? (largura - GAP_COLUNA * (dados.length - 1)) / dados.length
    : 0;
  const centroDe = (i: number) => i * (larguraColuna + GAP_COLUNA) + larguraColuna / 2;

  // Em coordenadas de tela (origem no topo), que é como o RN posiciona.
  const pontos = dados.map((d, i) => ({ x: centroDe(i), y: area - alturaDe(d.saldo) }));
  const primeiroPrevisto = dados.findIndex((d) => d.previsto);

  return (
    <View>
      {/* legenda: 3 séries sempre têm legenda, pra identidade não ficar só na cor */}
      <View style={styles.legenda}>
        {[
          { cor: COR_ENTRADA, rotulo: 'Entrou', linha: false },
          { cor: COR_SAIDA, rotulo: 'Saiu', linha: false },
          { cor: colors.onSurface, rotulo: 'Líquido', linha: true },
        ].map((s) => (
          <View key={s.rotulo} style={styles.legendaItem}>
            <View
              style={[
                s.linha ? styles.legendaLinha : styles.legendaCor,
                { backgroundColor: s.cor },
              ]}
            />
            <Txt variant="caption" color={colors.onSurfaceVariant}>
              {s.rotulo}
            </Txt>
          </View>
        ))}
      </View>

      <View
        style={[styles.plot, { height: ALTURA }]}
        onLayout={(e: LayoutChangeEvent) => setLargura(e.nativeEvent.layout.width)}
      >
        {dados.map((d) => {
          const emFoco = d.mes === (tocado ?? mesAtivo);
          const mesNum = Number(d.mes.slice(5, 7)) - 1;
          const opacidade = emFoco ? 1 : 0.38;
          return (
            <Pressable
              key={d.mes}
              style={styles.coluna}
              onPress={() => {
                setTocado(d.mes);
                onSelecionar?.(d.mes);
              }}
              accessibilityRole="button"
              accessibilityLabel={
                `${MES_CURTO[mesNum]}${d.previsto ? ' (previsão)' : ''}: ` +
                `entrou ${money(d.entradas)}, saiu ${money(d.saidas)}, ` +
                `líquido ${money(d.saldo)}`
              }
            >
              {/* paddingBottom = linha do zero: com líquido negativo o fundo do
                  gráfico fica abaixo de zero, e as barras têm que subir de lá */}
              <View style={[styles.barras, { height: area, paddingBottom: zero }]}>
                {/* Mês previsto vai vazado: é projeção, não pode ter o mesmo
                    peso visual de um mês que já aconteceu. */}
                <Barra
                  altura={alturaDe(d.entradas) - zero}
                  cor={COR_ENTRADA}
                  opacidade={opacidade}
                  previsto={d.previsto}
                />
                <Barra
                  altura={alturaDe(d.saidas) - zero}
                  cor={COR_SAIDA}
                  opacidade={opacidade}
                  previsto={d.previsto}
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

        {/* Camada da linha, por cima das barras e sem roubar o toque delas. */}
        {largura > 0 && (
          <View style={[styles.camadaLinha, { height: area }]} pointerEvents="none">
            {/* zero visível só quando há líquido negativo: sem isso a linha
                cruzaria o nada e não daria pra ver onde o mês virou prejuízo */}
            {base < 0 && <View style={[styles.linhaZero, { bottom: zero }]} />}

            {pontos.slice(0, -1).map((p, i) => (
              <Segmento key={dados[i].mes} de={p} para={pontos[i + 1]} cor={colors.onSurface} />
            ))}

            {pontos.map((p, i) => (
              <View
                key={dados[i].mes}
                style={[
                  styles.ponto,
                  {
                    left: p.x - 4,
                    top: p.y - 4,
                    backgroundColor: dados[i].previsto ? colors.surface : colors.onSurface,
                    borderColor: colors.onSurface,
                  },
                ]}
              />
            ))}

            {/* Pontilhado separando o que aconteceu do que é previsão. */}
            {primeiroPrevisto > 0 && (
              <Pontilhado
                x={centroDe(primeiroPrevisto) - larguraColuna / 2 - GAP_COLUNA / 2}
                altura={area}
                cor={colors.outline}
              />
            )}
          </View>
        )}
      </View>

      {/* rótulo direto só do mês em foco, em vez de número em toda barra */}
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

function Barra({
  altura,
  cor,
  opacidade,
  previsto,
}: {
  altura: number;
  cor: string;
  opacidade: number;
  previsto?: boolean;
}) {
  return (
    <View
      style={{
        flex: 1,
        maxWidth: 30,
        height: Math.max(3, altura),
        borderTopLeftRadius: 4,
        borderTopRightRadius: 4,
        opacity: opacidade,
        backgroundColor: previsto ? 'transparent' : cor,
        borderWidth: previsto ? 1.5 : 0,
        borderColor: cor,
      }}
    />
  );
}

/**
 * Um trecho da linha, entre dois meses.
 *
 * Sem SVG: é uma View fina girada. O RN gira em torno do CENTRO, então a View
 * é posicionada com o centro no meio do segmento e depois rotacionada — daí o
 * cálculo do meio em vez de simplesmente ancorar no ponto de partida.
 */
function Segmento({
  de,
  para,
  cor,
}: {
  de: { x: number; y: number };
  para: { x: number; y: number };
  cor: string;
}) {
  const dx = para.x - de.x;
  const dy = para.y - de.y;
  const comprimento = Math.hypot(dx, dy);
  if (!Number.isFinite(comprimento) || comprimento === 0) return null;

  const meioX = (de.x + para.x) / 2;
  const meioY = (de.y + para.y) / 2;

  return (
    <View
      style={{
        position: 'absolute',
        left: meioX - comprimento / 2,
        top: meioY - ESPESSURA_LINHA / 2,
        width: comprimento,
        height: ESPESSURA_LINHA,
        borderRadius: ESPESSURA_LINHA,
        backgroundColor: cor,
        transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
      }}
    />
  );
}

/** Tracinhos empilhados. `borderStyle: 'dashed'` é irregular no Android. */
function Pontilhado({ x, altura, cor }: { x: number; altura: number; cor: string }) {
  const traco = 5;
  const vao = 4;
  const quantos = Math.floor(altura / (traco + vao));
  return (
    <>
      {Array.from({ length: quantos }, (_, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: x,
            top: i * (traco + vao),
            width: 1.5,
            height: traco,
            backgroundColor: cor,
            opacity: 0.6,
          }}
        />
      ))}
    </>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    legenda: { flexDirection: 'row', gap: spacing.lg, marginBottom: spacing.md },
    legendaItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
    legendaCor: { width: 10, height: 10, borderRadius: 3 },
    legendaLinha: { width: 14, height: 2.5, borderRadius: 2 },
    plot: { flexDirection: 'row', alignItems: 'flex-end', gap: GAP_COLUNA },
    coluna: { flex: 1, alignItems: 'center', gap: spacing.sm },
    // folga entre as barras do mesmo mês, pra não lerem como uma só
    barras: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'center',
      alignSelf: 'stretch',
      gap: 3,
    },
    camadaLinha: { position: 'absolute', left: 0, right: 0, top: 0 },
    linhaZero: {
      position: 'absolute',
      left: 0,
      right: 0,
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.outline,
    },
    ponto: { position: 'absolute', width: 8, height: 8, borderRadius: 4, borderWidth: 2 },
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

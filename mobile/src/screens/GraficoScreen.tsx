import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Banner, Card, Chip, Loading, Screen, SectionLabel, Txt } from '../components';
import {
  AreaGradiente,
  BarrasGradiente,
  LinhaLegenda,
  Rosca,
  type FatiaRosca,
} from '../components/graficos';
import { getCategorias, getResumoMensal } from '../data/api';
import { useResource } from '../data/useResource';
import { money } from '../lib/date';
import { spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import type { FinanceiroStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<FinanceiroStackParamList, 'Grafico'>;

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const ROTULO_CATEGORIA: Record<string, string> = {
  alimentacao: 'Restaurante',
  mercado: 'Mercado',
  transporte: 'Transporte',
  saude: 'Saúde',
  educacao: 'Educação',
  assinatura: 'Assinaturas',
  lazer: 'Lazer',
  casa: 'Casa',
  vestuario: 'Vestuário',
  academia: 'Academia',
  servicos: 'Serviços',
  outros: 'Sem categoria',
};

type Aba = 'dia' | 'categoria' | 'mes';

export function GraficoScreen({ route }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [aba, setAba] = useState<Aba>('dia');
  const [mes, setMes] = useState(route.params?.mes ?? new Date().toISOString().slice(0, 7));
  const [largura, setLargura] = useState(0);
  const [diaTocado, setDiaTocado] = useState<number | null>(null);

  const buscar = useCallback(
    async () => ({
      detalhe: await getCategorias(mes),
      resumo: await getResumoMensal(12),
    }),
    [mes],
  );

  const { data, primeiraCarga, refreshing, error, clearError, reload } = useResource(buscar, {
    detalhe: { categorias: [], dias: [], total: 0 },
    resumo: [],
  });

  // Uma paleta por categoria, estável: a cor tem que ser a mesma toda vez que
  // você abre a tela, senão a legenda precisa ser relida do zero a cada visita.
  const cores = useMemo(
    () => [
      colors.primary,
      '#C77733',
      '#4FA3C7',
      '#C75C8A',
      '#5FA872',
      '#9B78E0',
      '#C7A233',
      colors.onSurfaceMuted,
    ],
    [colors],
  );

  if (primeiraCarga) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  const { detalhe, resumo } = data;
  const [ano, m] = mes.split('-').map(Number);

  const fatias: FatiaRosca[] = detalhe.categorias.map((c, i) => ({
    rotulo: ROTULO_CATEGORIA[c.categoria] ?? c.categoria,
    valor: c.total,
    cor: cores[i % cores.length],
  }));

  const pontosDia = detalhe.dias.map((d) => ({
    rotulo: String(Number(d.data.slice(8, 10))),
    valor: d.total,
  }));

  const pontosMes = resumo.map((r) => ({
    rotulo: MESES[Number(r.mes.slice(5, 7)) - 1],
    valor: r.saidas,
    previsto: r.previsto,
  }));

  const diaSelecionado = diaTocado !== null ? detalhe.dias[diaTocado] : null;

  return (
    <Screen onRefresh={reload} refreshing={refreshing}>
      {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

      {/* navegação de mês, igual à do Financeiro pra não reaprender */}
      <View style={styles.mesNav}>
        <Pressable onPress={() => setMes(deslocar(mes, -1))} hitSlop={12} accessibilityLabel="Mês anterior">
          <Ionicons name="chevron-back" size={22} color={colors.onSurfaceVariant} />
        </Pressable>
        <Txt variant="heading">{`${MESES[m - 1]} de ${ano}`}</Txt>
        <Pressable onPress={() => setMes(deslocar(mes, 1))} hitSlop={12} accessibilityLabel="Próximo mês">
          <Ionicons name="chevron-forward" size={22} color={colors.onSurfaceVariant} />
        </Pressable>
      </View>

      <Card>
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          SAÍDAS DO MÊS
        </Txt>
        <Txt variant="numericLarge">{money(detalhe.total)}</Txt>
      </Card>

      <View style={styles.abas}>
        <Chip label="Por dia" selected={aba === 'dia'} onPress={() => setAba('dia')} />
        <Chip label="Por categoria" selected={aba === 'categoria'} onPress={() => setAba('categoria')} />
        <Chip label="Mês a mês" selected={aba === 'mes'} onPress={() => setAba('mes')} />
      </View>

      {aba === 'dia' && (
        <Card>
          <SectionLabel>Gasto dia a dia</SectionLabel>
          <View onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
            {largura > 0 && pontosDia.length > 0 && (
              <BarrasGradiente
                pontos={pontosDia}
                largura={largura}
                altura={190}
                destaque={diaTocado ?? undefined}
              />
            )}
          </View>

          {/* Toque por dia: a barra é estreita demais pra ser alvo confortável,
              então a escolha vira uma lista de chips embaixo. */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dias}>
            {detalhe.dias.map((d, i) => (
              <Pressable
                key={d.data}
                onPress={() => setDiaTocado(diaTocado === i ? null : i)}
                style={[styles.dia, diaTocado === i && styles.diaOn]}
                accessibilityRole="button"
                accessibilityLabel={`Dia ${Number(d.data.slice(8, 10))}: ${money(d.total)}`}
              >
                <Txt
                  variant="caption"
                  color={diaTocado === i ? colors.onPrimaryContainer : colors.onSurfaceVariant}
                >
                  {Number(d.data.slice(8, 10))}
                </Txt>
              </Pressable>
            ))}
          </ScrollView>

          {diaSelecionado ? (
            <Txt variant="bodyMedium" style={styles.detalheDia}>
              Dia {Number(diaSelecionado.data.slice(8, 10))}: {money(diaSelecionado.total)}
            </Txt>
          ) : (
            <Txt variant="caption" color={colors.onSurfaceMuted} style={styles.detalheDia}>
              {pontosDia.length === 0
                ? 'Nenhum gasto neste mês.'
                : 'Toque num dia para ver o valor.'}
            </Txt>
          )}
        </Card>
      )}

      {aba === 'categoria' && (
        <Card>
          <SectionLabel>Para onde foi</SectionLabel>
          <View style={styles.roscaWrap}>
            <Rosca
              fatias={fatias}
              centro={money(detalhe.total)}
              rodape={`${detalhe.categorias.length} categorias`}
            />
          </View>

          <View style={styles.divisor} />

          {fatias.map((f) => (
            <LinhaLegenda
              key={f.rotulo}
              cor={f.cor}
              rotulo={f.rotulo}
              valor={money(f.valor)}
              percentual={detalhe.total > 0 ? (f.valor / detalhe.total) * 100 : 0}
            />
          ))}

          {fatias.length === 0 && (
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              Nenhum gasto neste mês.
            </Txt>
          )}
        </Card>
      )}

      {aba === 'mes' && (
        <Card>
          <SectionLabel>Saídas nos últimos 12 meses</SectionLabel>
          <View onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
            {largura > 0 && pontosMes.length > 0 && (
              <AreaGradiente pontos={pontosMes} largura={largura} altura={200} cor="#C77733" />
            )}
          </View>
          <View style={styles.rotulos}>
            {pontosMes.map((p, i) => (
              <Txt key={i} variant="caption" color={colors.onSurfaceMuted} style={styles.rotulo}>
                {p.rotulo}
              </Txt>
            ))}
          </View>
        </Card>
      )}
    </Screen>
  );
}

/** '2026-09' + n meses */
function deslocar(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    mesNav: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.sm,
    },
    abas: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
    dias: { marginTop: spacing.md },
    dia: {
      minWidth: 34,
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.sm,
      borderRadius: 999,
      alignItems: 'center',
      marginRight: spacing.xs,
      backgroundColor: colors.surfaceHigh,
    },
    diaOn: { backgroundColor: colors.primaryContainer },
    detalheDia: { marginTop: spacing.md },
    roscaWrap: { alignItems: 'center', paddingVertical: spacing.lg },
    divisor: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.outlineVariant,
      marginVertical: spacing.md,
    },
    rotulos: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xs },
    rotulo: { flex: 1, textAlign: 'center' },
  });

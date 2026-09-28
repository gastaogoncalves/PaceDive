import React, { useCallback, useMemo, useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Banner, Card, Chip, EditarValor, Loading, Screen, SectionLabel, Txt } from '../components';
import { camposDoGasto, salvarGasto } from '../data/editarGasto';
import {
  AreaGradiente,
  BarrasGradiente,
  coresDeFluxo,
  LegendaSeries,
  LinhaLegenda,
  Rosca,
  type FatiaRosca,
  type Serie,
} from '../components/graficos';
import { getCategorias, getExpenses, getResumoMensal } from '../data/api';
import type { Expense } from '../data/types';
import { useResource } from '../data/useResource';
import { money } from '../lib/date';
import { spacing, touch, useCores } from '../theme';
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
  // Tocar num gasto da categoria edita, igual no Financeiro.
  const [editando, setEditando] = useState<Expense | null>(null);
  const [mes, setMes] = useState(route.params?.mes ?? new Date().toISOString().slice(0, 7));
  const [largura, setLargura] = useState(0);
  const [diaTocado, setDiaTocado] = useState<number | null>(null);
  const [mesTocado, setMesTocado] = useState<number | null>(null);
  const [categoriaAberta, setCategoriaAberta] = useState<number | null>(null);

  // A lista abre e fecha animada, e não de estalo: a rosca anima a saída da
  // fatia, e a lista surgir sem transição embaixo dela quebraria o gesto em
  // duas coisas desencontradas.
  const alternarCategoria = (i: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setCategoriaAberta((atual) => (atual === i ? null : i));
  };
  const fluxo = coresDeFluxo(colors);

  const buscar = useCallback(
    async () => ({
      detalhe: await getCategorias(mes),
      resumo: await getResumoMensal(12),
      // Os gastos em si, pra abrir o que tem DENTRO de cada categoria.
      gastos: await getExpenses(mes),
    }),
    [mes],
  );

  const { data, primeiraCarga, refreshing, error, clearError, reload } = useResource(buscar, {
    detalhe: { categorias: [], dias: [], total: 0 },
    resumo: [],
    gastos: [] as Expense[],
  });

  // Uma paleta por categoria, estável: a cor tem que ser a mesma toda vez que
  // você abre a tela, senão a legenda precisa ser relida do zero a cada visita.
  // Todas vêm da paleta ativa: os literais que estavam aqui eram tons do tema
  // escuro, que sobre o fundo branco perdiam contraste — e dois deles viraram
  // a mesma cor quando o app ficou laranja.
  const cores = useMemo(
    () => [
      colors.primary,
      colors.blue,
      colors.green,
      colors.pink,
      colors.violet,
      colors.teal,
      colors.danger,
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

  const series: Serie[] = [
    {
      nome: 'Saídas',
      cor: fluxo.saida,
      pontos: resumo.map((r) => ({
        rotulo: MESES[Number(r.mes.slice(5, 7)) - 1],
        valor: r.saidas,
        previsto: r.previsto,
      })),
    },
    {
      nome: 'Entradas',
      cor: fluxo.entrada,
      pontos: resumo.map((r) => ({
        rotulo: MESES[Number(r.mes.slice(5, 7)) - 1],
        valor: r.entradas,
        previsto: r.previsto,
      })),
    },
  ];

  // Sem categoria conta como "outros" — é a mesma regra do servidor, senão a
  // soma dos itens abertos não bateria com o valor da fatia.
  const itensDa = (categoria: string | undefined) =>
    data.gastos
      .filter((g) => (g.category ?? 'outros') === categoria)
      .sort((a, b) => b.amount - a.amount);

  const diaSelecionado = diaTocado !== null ? detalhe.dias[diaTocado] : null;
  const mesSelecionado = mesTocado !== null ? resumo[mesTocado] : null;

  // Contexto pro número solto fazer sentido: um dia de R$ 180 é caro ou normal?
  // Só dá pra dizer comparando com a média dos dias em que houve gasto.
  const mediaDia =
    detalhe.dias.length > 0 ? detalhe.total / detalhe.dias.length : 0;
  const maiorDia = detalhe.dias.reduce(
    (a, d) => (d.total > a.total ? d : a),
    { data: '', total: 0 },
  );

  return (
    <Screen onRefresh={reload} refreshing={refreshing}>
      {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

      {/* navegação de mês, igual à do Financeiro pra não reaprender */}
      <View style={styles.mesNav}>
        <Pressable
          onPress={() => {
            setCategoriaAberta(null);
            setMes(deslocar(mes, -1));
          }}
          hitSlop={12}
          accessibilityLabel="Mês anterior"
        >
          <Ionicons name="chevron-back" size={22} color={colors.onSurfaceVariant} />
        </Pressable>
        <Txt variant="heading">{`${MESES[m - 1]} de ${ano}`}</Txt>
        <Pressable
          onPress={() => {
            setCategoriaAberta(null);
            setMes(deslocar(mes, 1));
          }}
          hitSlop={12}
          accessibilityLabel="Próximo mês"
        >
          <Ionicons name="chevron-forward" size={22} color={colors.onSurfaceVariant} />
        </Pressable>
      </View>

      <Card>
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          SAÍDAS DO MÊS
        </Txt>
        <Txt variant="numericLarge">{money(detalhe.total)}</Txt>
        {detalhe.dias.length > 0 && (
          <Txt variant="caption" color={colors.onSurfaceMuted}>
            {`${detalhe.dias.length} ${detalhe.dias.length === 1 ? 'dia' : 'dias'} com gasto · média de ${money(mediaDia)}`}
          </Txt>
        )}
      </Card>

      <View style={styles.abas}>
        <Chip label="Por dia" selected={aba === 'dia'} onPress={() => setAba('dia')} />
        <Chip label="Por categoria" selected={aba === 'categoria'} onPress={() => setAba('categoria')} />
        <Chip label="Mês a mês" selected={aba === 'mes'} onPress={() => setAba('mes')} />
      </View>

      {aba === 'dia' && (
        <Card>
          <SectionLabel>Gasto dia a dia</SectionLabel>

          {/* A linha de destaque fica ACIMA do desenho e sempre ocupa o mesmo
              espaço: se aparecesse só ao tocar, o gráfico pularia pra baixo a
              cada toque. */}
          <View style={styles.destaque}>
            {diaSelecionado ? (
              <>
                <Txt variant="numericLarge">{money(diaSelecionado.total)}</Txt>
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  {`dia ${Number(diaSelecionado.data.slice(8, 10))} · ${
                    diaSelecionado.total > mediaDia ? 'acima' : 'abaixo'
                  } da média do mês`}
                </Txt>
              </>
            ) : (
              <>
                <Txt variant="numericLarge">{money(maiorDia.total)}</Txt>
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  {maiorDia.data
                    ? `maior dia do mês (${Number(maiorDia.data.slice(8, 10))}) · toque numa coluna`
                    : 'nenhum gasto neste mês'}
                </Txt>
              </>
            )}
          </View>

          <View onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
            {largura > 0 && pontosDia.length > 0 && (
              <BarrasGradiente
                pontos={pontosDia}
                largura={largura}
                altura={230}
                // Cada coluna é gasto do dia, e gasto é vermelho no app todo.
                cor={colors.gasto}
                selecionado={diaTocado}
                onSelecionar={(i) => setDiaTocado(diaTocado === i ? null : i)}
              />
            )}
          </View>
        </Card>
      )}

      {aba === 'categoria' && (
        <Card>
          <SectionLabel>Para onde foi</SectionLabel>
          <View style={styles.roscaWrap}>
            <Rosca
              fatias={fatias}
              centro={money(categoriaAberta !== null ? fatias[categoriaAberta]?.valor ?? detalhe.total : detalhe.total)}
              rodape={
                categoriaAberta !== null
                  ? fatias[categoriaAberta]?.rotulo
                  : `${detalhe.categorias.length} categorias`
              }
              selecionada={categoriaAberta}
              onSelecionar={alternarCategoria}
            />
          </View>

          <View style={styles.divisor} />

          {fatias.map((f, i) => (
            <View key={f.rotulo}>
              <LinhaLegenda
                cor={f.cor}
                rotulo={f.rotulo}
                valor={money(f.valor)}
                percentual={detalhe.total > 0 ? (f.valor / detalhe.total) * 100 : 0}
                selecionada={categoriaAberta === i}
                onPress={() => alternarCategoria(i)}
              />

              {/* Os gastos DAQUELA categoria, abrindo logo embaixo dela — e
                  não no fim da lista, que obrigaria a procurar o que acabou
                  de ser tocado. Do maior pro menor, pela mesma razão da tela
                  do Financeiro: o grosso primeiro. */}
              {categoriaAberta === i && (
                <View style={[styles.itens, { borderLeftColor: f.cor }]}>
                  {itensDa(detalhe.categorias[i]?.categoria).map((g) => (
                    <Pressable
                      key={`${g.id}-${g.date}`}
                      style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}
                      onPress={() => setEditando(g)}
                      accessibilityRole="button"
                      accessibilityLabel={`Editar ${g.desc}`}
                    >
                      <Txt variant="callout" numberOfLines={1} style={styles.flex}>
                        {g.desc}
                      </Txt>
                      <Txt variant="caption" color={colors.onSurfaceMuted}>
                        {Number(g.date.slice(8, 10))}/{Number(g.date.slice(5, 7))}
                      </Txt>
                      <Txt variant="numeric" color={colors.onSurfaceVariant}>
                        {money(g.amount)}
                      </Txt>
                    </Pressable>
                  ))}
                  {itensDa(detalhe.categorias[i]?.categoria).length === 0 && (
                    <Txt variant="caption" color={colors.onSurfaceMuted}>
                      Nenhum gasto encontrado nessa categoria.
                    </Txt>
                  )}
                </View>
              )}
            </View>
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
          <SectionLabel>Entradas e saídas nos últimos 12 meses</SectionLabel>

          <View style={styles.destaque}>
            {mesSelecionado ? (
              <>
                <Txt variant="numericLarge">{money(mesSelecionado.saldo)}</Txt>
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  {`sobrou em ${MESES[Number(mesSelecionado.mes.slice(5, 7)) - 1]} · entrou ${money(
                    mesSelecionado.entradas,
                  )}, saiu ${money(mesSelecionado.saidas)}`}
                </Txt>
              </>
            ) : (
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                Toque num mês para ver o saldo. Linha pontilhada é projeção.
              </Txt>
            )}
          </View>

          <View onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
            {largura > 0 && resumo.length > 0 && (
              <AreaGradiente
                series={series}
                largura={largura}
                altura={240}
                selecionado={mesTocado}
                onSelecionar={(i) => setMesTocado(mesTocado === i ? null : i)}
              />
            )}
          </View>

          <LegendaSeries series={[{ nome: 'Saídas', cor: fluxo.saida }, { nome: 'Entradas', cor: fluxo.entrada }]} />
        </Card>
      )}
      <EditarValor
        key={editando ? `gasto-${editando.id}` : 'fechado'}
        titulo="Editar gasto"
        campos={editando ? camposDoGasto(editando) : null}
        onFechar={() => setEditando(null)}
        onSalvar={async (v) => {
          if (!editando) return;
          await salvarGasto(editando, v);
          reload();
        }}
      />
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
    destaque: { minHeight: 58, justifyContent: 'center', marginBottom: spacing.sm },
    roscaWrap: { alignItems: 'center', paddingVertical: spacing.md },
    flex: { flex: 1 },
    itens: {
      marginLeft: spacing.lg,
      marginBottom: spacing.sm,
      paddingLeft: spacing.md,
      borderLeftWidth: 2,
      gap: spacing.xs,
    },
    item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, minHeight: touch.min },
    divisor: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.outlineVariant,
      marginVertical: spacing.md,
    },
  });

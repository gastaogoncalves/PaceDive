import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, UIManager, View } from 'react-native';
import { animarLayout } from '../lib/movimento';
import { atualizarWidget, marcarNoWidget } from '../widget/atualizarWidget';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { TarefasStackParamList } from '../navigation/types';
import { Ionicons } from '@expo/vector-icons';
import {
  Banner,
  Button,
  Card,
  Chip,
  EmptyState,
  Input,
  Loading,
  Screen,
  SectionLabel,
  Txt,
} from '../components';
import { useResource } from '../data/useResource';
import {
  apiIsConfigured,
  createEvent,
  deleteEvent,
  getEvents,
  getFeriados,
  getLocal,
  salvarLocal,
  updateEvent,
  getMarcados,
  marcarFeito,
} from '../data/api';
import {
  EVENT_LABEL,
  EVENT_REPEATS,
  EVENT_TYPES,
  REPEAT_LABEL,
  REPETICOES_MENSAIS,
  type AppEvent,
  type EventRepeat,
  type EventType,
  CORES_DE_EVENTO,
  type CorDeEvento,
  type Feriado,
  type Local,
  TIPO_DE_FERIADO_LABEL,
} from '../data/types';
import { radius, spacing, useCores, touch } from '../theme';
import type { Paleta } from '../theme/paletas';
import { addDays, humanDate, longDate, monthLabel, todayISO, WEEKDAYS_FULL, weekdayIndex } from '../lib/date';
import { useAlturaTeclado } from '../lib/useTeclado';
import { Alerta as Alert, Calendario, EscolherLocal, SeletorDeHora } from '../components';
import { expandir, rotuloDeRepeticao } from '../lib/recorrencia';
import { corDoTipo, corNaTela, corPadraoDoTipo, mesmoTipo, nomeDaCor } from '../lib/coresDeEvento';

// LayoutAnimation no Android precisa ser ligado explicitamente.
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/** "Outubro", ou "Janeiro de 2027" quando o mês é de outro ano. */
function nomeDoMes(mes: string, hoje: string): string {
  const nome = monthLabel(`${mes}-01`);
  const titulo = nome.charAt(0).toUpperCase() + nome.slice(1);
  return mes.slice(0, 4) === hoje.slice(0, 4) ? titulo : `${titulo} de ${mes.slice(0, 4)}`;
}

interface Props {
  /**
   * A Agenda (pedido do dono, 07/10): o calendário começa nas 2 semanas
   * (esta e a próxima) e "Ver o mês" abre o mês inteiro; embaixo do dia vem
   * isto (Tarefas | Notas). O mês por mês e o "Já passou" ficam só com o mês
   * aberto.
   */
  embaixo?: React.ReactNode;
  /**
   * Um "Novo" só na Agenda (2.66.1, dono: "muito poluída, junte tarefa e
   * compromisso numa coisa só"): tocar abre Compromisso | Tarefa | Nota.
   */
  aoNovo?: (tipo: 'tarefa' | 'nota') => void;
}

export function CalendarioScreen({ embaixo, aoNovo }: Props = {}) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { data: events, loading, refreshing, error, clearError, reload, mutate } = useResource(
    getEvents,
    [] as AppEvent[],
  );
  // O widget da tela inicial lê o que a Agenda viu por último.
  useEffect(() => {
    if (!loading) atualizarWidget(events);
  }, [events, loading]);

  // Voltar pra esta tela recarrega: o que mudou no Calendário aparece na Agenda.
  const primeiroFoco = React.useRef(true);
  const recarregar = React.useRef(reload);
  recarregar.current = reload;
  useFocusEffect(
    useCallback(() => {
      if (primeiroFoco.current) {
        primeiroFoco.current = false;
        return;
      }
      recarregar.current();
    }, []),
  );
  const [criando, setCriando] = useState(false);
  const [escolhendoNovo, setEscolhendoNovo] = useState(false);
  // O compromisso aberto pra editar. Numa série, é o ORIGINAL (a data de
  // início), não a ocorrência tocada: editar muda a série inteira.
  const [editando, setEditando] = useState<AppEvent | null>(null);
  const [diaAberto, setDiaAberto] = useState<string | null>(null);
  // Na Agenda, só os próximos dias; "Ver o mês" abre a tela Calendário
  // (pedido do dono, 08/10: tela nova com voltar, e não expandir).
  const mesInteiro = !embaixo;
  const navigation = useNavigation<NativeStackNavigationProp<TarefasStackParamList>>();
  const hoje = todayISO();
  // O "+" da Home abre esta tela já com o "Novo compromisso" aberto.
  const route = useRoute<RouteProp<TarefasStackParamList, 'Calendario'>>();
  const pediuNovo = mesInteiro && !!route.params?.novo;
  useEffect(() => {
    if (!pediuNovo) return;
    setCriando(true);
    navigation.setParams({ novo: undefined });
  }, [pediuNovo, navigation]);

  // Feriados. A flag e a cidade moram no servidor (`/api/local`), então valem
  // no celular e no site. `indisponivel` = o servidor ainda não tem a tabela:
  // a flag some em vez de mostrar erro, como o Contador na Rotina.
  const [local, setLocal] = useState<Local | null>(null);
  const [estadoLocal, setEstadoLocal] = useState<'carregando' | 'ok' | 'indisponivel'>('carregando');
  const [pedindoLocal, setPedindoLocal] = useState(false);
  const [feriados, setFeriados] = useState<Feriado[]>([]);
  const mostrarFeriados = !!local?.feriados;

  // Quantos anos a agenda mostra: começa no atual, e "Ver mais" soma o
  // seguinte (até 3 à frente). `fimDaAgenda` é o último dia que aparece.
  const [qtdAnos, setQtdAnos] = useState(1);
  const anoAtual = Number(hoje.slice(0, 4));
  const ultimoAno = anoAtual + qtdAnos - 1;
  const fimDaAgenda = `${ultimoAno}-12-31`;
  const verMais = () => {
    animarLayout();
    setQtdAnos((n) => n + 1);
  };

  useEffect(() => {
    getLocal()
      .then((l) => {
        setLocal(l);
        setEstadoLocal('ok');
      })
      .catch(() => setEstadoLocal('indisponivel'));
  }, []);

  useEffect(() => {
    if (!mostrarFeriados) {
      setFeriados([]);
      return;
    }
    let valendo = true;
    const ate = fimDaAgenda > addDays(hoje, 365) ? fimDaAgenda : addDays(hoje, 365);
    getFeriados(addDays(hoje, -60), ate)
      .then((f) => valendo && setFeriados(f))
      .catch(() => valendo && setFeriados([]));
    return () => {
      valendo = false;
    };
  }, [mostrarFeriados, local?.ibge, hoje, fimDaAgenda]);

  // O mês aberto na agenda. `undefined` = o padrão (o mês atual aberto);
  // `null` = você fechou tudo.
  const [mesAberto, setMesAberto] = useState<string | null | undefined>(undefined);
  const alternarMes = (mes: string, aberto: boolean) => {
    animarLayout();
    setMesAberto(aberto ? null : mes);
  };

  const feriadoDoDia = useMemo(() => new Map(feriados.map((f) => [f.date, f])), [feriados]);

  async function alternarFeriados() {
    // Ligar sem cidade: pergunta primeiro. Sem ela, só daria pra mostrar os
    // nacionais — e os que pegam de surpresa são os da cidade.
    if (!local) {
      setPedindoLocal(true);
      return;
    }
    try {
      setLocal(await salvarLocal({ feriados: !local.feriados }));
    } catch (e) {
      Alert.alert('Não consegui mudar', e instanceof Error ? e.message : 'Tente de novo.');
    }
  }

  // Agrupa por data e joga o passado pro fim, colapsado numa seção só.
  const { futuros, meses, passados } = useMemo(() => {
    // Expande a recorrência antes de listar: "toda semana" tem que aparecer
    // toda semana. A janela vai de hoje a um ano — o bastante pro calendário e
    // pra lista, e com fim, porque repetição sem fim não tem lista.
    // "Todo dia" fica fora da lista e da grade (seriam 365 linhas e todo dia
    // sublinhado): ele aparece no cartão do dia, com o quadradinho de feito.
    const ordenado = expandir(
      events.filter((e) => e.repeat !== 'diaria'),
      addDays(hoje, -365),
      fimDaAgenda > addDays(hoje, 365) ? fimDaAgenda : addDays(hoje, 365),
    );
    // A agenda vai de hoje até o fim do último ano aberto: o atual, e os
    // seguintes só pelo "Ver mais" (pedido do dono). O dia tocado na grade
    // aparece no cartão do dia, acima — a agenda não muda.
    const ano = hoje.slice(0, 4);
    const futuros = ordenado.filter((e) => e.date >= hoje && e.date <= fimDaAgenda);
    const passados = ordenado.filter((e) => e.date < hoje).reverse();
    const porData = new Map<string, AppEvent[]>();
    // Os feriados entram entre os compromissos, do mesmo jeito: até o fim do
    // ano, cada um no seu mês. Com um dia escolhido, só o dele.
    for (const f of feriados) {
      const entra = f.date >= hoje && f.date <= fimDaAgenda;
      if (entra) porData.set(f.date, []);
    }
    for (const e of futuros) porData.set(e.date, [...(porData.get(e.date) ?? []), e]);
    const datas = [...porData.entries()].sort(([a], [b]) => a.localeCompare(b));
    // Os dias do mesmo mês ficam juntos num bloco que abre e fecha, como as
    // categorias do Financeiro: a agenda de um ano inteiro vira uma lista
    // curta de meses em vez de dezenas de datas soltas.
    //
    // Sem dia escolhido, TODO mês daqui até dezembro entra, mesmo vazio
    // (pular um mês faria parecer que ele sumiu). Dos anos seguintes, só os
    // meses que têm alguma coisa.
    const porMes = new Map<string, [string, AppEvent[]][]>();
    for (let m = Number(hoje.slice(5, 7)); m <= 12; m++) porMes.set(`${ano}-${String(m).padStart(2, '0')}`, []);
    for (const d of datas) porMes.set(d[0].slice(0, 7), [...(porMes.get(d[0].slice(0, 7)) ?? []), d]);
    return { futuros: datas, meses: [...porMes.entries()], passados };
  }, [events, hoje, feriados, fimDaAgenda]);

  // O cartão do dia (opção B da prévia, escolhida pelo dono em 06/10): o dia
  // tocado na grade, ou hoje. Na ordem do horário; sem hora vem primeiro.
  const diaDoCartao = diaAberto ?? hoje;
  const doDia = useMemo(
    () =>
      expandir(events, diaDoCartao, diaDoCartao)
        .filter((e) => e.date === diaDoCartao)
        .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '')),
    [events, diaDoCartao],
  );
  // A rotina (2.66.0): o que repete "Todo dia" ganha um quadradinho de feito
  // no cartão do dia — o mesmo que o widget "Rotina de hoje" marca.
  const [feitosDoDia, setFeitosDoDia] = useState<Set<number>>(new Set());
  const temRotina = doDia.some((e) => e.repeat === 'diaria');
  useEffect(() => {
    if (!temRotina || diaDoCartao > hoje) return setFeitosDoDia(new Set());
    let valendo = true;
    getMarcados(diaDoCartao, diaDoCartao)
      .then((l) => valendo && setFeitosDoDia(new Set(l.map((m) => m.eventId))))
      .catch(() => {});
    return () => {
      valendo = false;
    };
  }, [temRotina, diaDoCartao, hoje]);
  const alternarFeito = (e: AppEvent) => {
    const feito = !feitosDoDia.has(e.id);
    Haptics.selectionAsync().catch(() => {});
    setFeitosDoDia((s) => {
      const n = new Set(s);
      if (feito) n.add(e.id);
      else n.delete(e.id);
      return n;
    });
    marcarNoWidget(e.id, diaDoCartao, feito);
    marcarFeito({ eventId: e.id, date: diaDoCartao, feito }).catch((err) => {
      setFeitosDoDia((s) => {
        const n = new Set(s);
        if (feito) n.delete(e.id);
        else n.add(e.id);
        return n;
      });
      marcarNoWidget(e.id, diaDoCartao, !feito);
      Alert.alert('Não consegui marcar', err instanceof Error ? err.message : 'Tente de novo.');
    });
  };
  const agoraHHMM = new Date().toTimeString().slice(0, 5);
  const jaPassou = (e: AppEvent) => diaDoCartao < hoje || (diaDoCartao === hoje && !!e.time && e.time < agoraHHMM);

  // As cores de cada dia, pro sublinhado do calendário.
  //
  // Repetidas viram uma só: dois compromissos da mesma cor no mesmo dia não
  // dizem mais do que um, e duas faixas iguais lado a lado só ocupam espaço.
  const coresPorDia = useMemo(() => {
    const mapa: Record<string, string[]> = {};
    for (const e of expandir(events.filter((e) => e.repeat !== 'diaria'), addDays(hoje, -400), addDays(hoje, 400))) {
      const cor = corNaTela(e, colors);
      const atual = mapa[e.date] ?? [];
      if (!atual.includes(cor)) mapa[e.date] = [...atual, cor];
    }
    return mapa;
  }, [events, colors, hoje]);

  // Feriado marca o dia inteiro na grade (caixa cinza, borda pontilhada), e
  // não o sublinhado — esse fica só pros compromissos.
  const diasDeFeriado = useMemo(() => {
    const mapa: Record<string, 'feriado' | 'facultativo'> = {};
    for (const f of feriados) mapa[f.date] = f.tipo === 'facultativo' ? 'facultativo' : 'feriado';
    return mapa;
  }, [feriados]);

  const remove = useCallback(
    (ev: AppEvent) => {
      Alert.alert('Excluir compromisso', `"${ev.title}" será removido.`, [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () =>
            mutate(
              (prev) => prev.filter((e) => e.id !== ev.id),
              () => deleteEvent(ev.id),
            ),
        },
      ]);
    },
    [mutate],
  );

  // Repinta os outros compromissos do mesmo tipo.
  //
  // Um por um, e não numa rota nova: são poucos compromissos por tipo num app
  // pessoal, e uma rota de atualização em massa é superfície a mais pra
  // manter e proteger por causa de um laço de três itens.
  const repintar = useCallback(
    async (tipo: string, cor: string, exceto: number) => {
      const mesmos = events.filter((e) => e.id !== exceto && mesmoTipo(e.type, tipo) && e.color !== cor);
      if (mesmos.length === 0) return;
      await Promise.allSettled(mesmos.map((e) => updateEvent(e.id, { color: cor })));
      reload();
    },
    [events, reload],
  );

  const save = useCallback(
    async (draft: Omit<AppEvent, 'id'>, corPraTodos: boolean) => {
      const alvo = editando;
      setCriando(false);
      setEditando(null);
      try {
        let id: number;
        if (alvo) {
          id = alvo.id;
          await mutate(
            (prev) => prev.map((e) => (e.id === alvo.id ? { ...e, ...draft } : e)),
            () => updateEvent(alvo.id, draft),
          );
        } else {
          const created = await createEvent(draft);
          id = created.id;
          mutate((prev) => [...prev, created], async () => {});
        }
        if (corPraTodos && draft.color) await repintar(draft.type, draft.color, id);
      } catch (e) {
        Alert.alert(
          alvo ? 'Não consegui salvar' : 'Não consegui criar',
          e instanceof Error ? e.message : 'Tente de novo.',
        );
      }
    },
    [mutate, editando, repintar],
  );

  if (loading) return <Screen><Loading /></Screen>;

  return (
    <>
      <Screen onRefresh={reload} refreshing={refreshing}>
        {!apiIsConfigured && (
          <Banner tone="warning" message="Dados de exemplo — configure EXPO_PUBLIC_API_URL no .env." />
        )}
        {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

        {/* O mês inteiro em cima, o dia embaixo (opção B, escolhida pelo dono
            em 06/10). Fica o desenho de sempre: contorno quadrado no dia de
            hoje, sublinhado com as cores do que há no dia, feriado pontilhado. */}
        <Card>
          <Calendario
            semanas={mesInteiro ? undefined : 2}
            titulo={mesInteiro ? undefined : 'Próximos dias'}
            marcados={coresPorDia}
            feriados={diasDeFeriado}
            selecionado={diaAberto}
            onSelecionar={(dia) => setDiaAberto(diaAberto === dia ? null : dia)}
          />
          {/* Legenda, sempre à vista (pedido do dono, 06/10). O "hoje" não
              entra: o contorno do dia de hoje se explica sozinho. */}
          <View style={styles.legenda}>
            <View style={styles.itemLegenda}>
              <View style={styles.amostraSublinhado}>
                <View style={[styles.faixaLegenda, { backgroundColor: corNaTela({ color: null, type: 'trabalho' }, colors) }]} />
                <View style={[styles.faixaLegenda, { backgroundColor: corNaTela({ color: null, type: 'pessoal' }, colors) }]} />
              </View>
              <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
                Compromisso
              </Txt>
            </View>
            <View style={styles.itemLegenda}>
              <View style={[styles.amostraDia, { borderColor: colors.primary }]} />
              <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
                Feriado
              </Txt>
            </View>
            <View style={styles.itemLegenda}>
              <View style={[styles.amostraDia, { borderColor: colors.outline }]} />
              <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
                Ponto facultativo
              </Txt>
            </View>
          </View>
          {estadoLocal === 'ok' && (
            <Pressable
              onPress={alternarFeriados}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: mostrarFeriados }}
              style={styles.flagFeriados}
            >
              <Ionicons
                name={mostrarFeriados ? 'checkbox' : 'square-outline'}
                size={20}
                color={mostrarFeriados ? colors.primary : colors.onSurfaceMuted}
              />
              <Txt variant="bodyMedium" style={styles.flex}>
                Mostrar feriados
              </Txt>
              {local && (
                <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
                  {local.cidade}, {local.uf}
                </Txt>
              )}
            </Pressable>
          )}
          {embaixo && (
            <Pressable
              onPress={() => navigation.navigate('Calendario')}
              accessibilityRole="button"
              style={styles.verOMes}
            >
              <Txt variant="bodyMedium" color={colors.onSurfaceVariant}>
                Ver o mês
              </Txt>
              <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceVariant} />
            </Pressable>
          )}
        </Card>

        <Card>
          <View style={styles.cabecalhoDoDia}>
            <Txt variant="subheading" style={styles.flex} numberOfLines={1}>
              {(() => {
                const t = longDate(diaDoCartao);
                return t.charAt(0).toUpperCase() + t.slice(1);
              })()}
            </Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              {doDia.length === 0
                ? 'Nada marcado'
                : `${doDia.length} ${doDia.length === 1 ? 'compromisso' : 'compromissos'}`}
            </Txt>
          </View>
          {(() => {
            const feriado = feriadoDoDia.get(diaDoCartao);
            return (
              feriado && (
                <View style={styles.itemDoDia}>
                  <View
                    style={[styles.barraDoDia, { backgroundColor: feriado.tipo === 'facultativo' ? colors.outline : colors.primary }]}
                  />
                  <View style={styles.texts}>
                    <Txt variant="bodyMedium" numberOfLines={1}>
                      {feriado.nome}
                    </Txt>
                    <Txt variant="caption" color={colors.onSurfaceMuted}>
                      {TIPO_DE_FERIADO_LABEL[feriado.tipo]}
                    </Txt>
                  </View>
                </View>
              )
            );
          })()}
          {doDia.map((e) => {
            const passou = jaPassou(e);
            return (
              <Pressable
                key={`${e.id}-${e.date}`}
                onPress={() => setEditando(events.find((x) => x.id === e.id) ?? e)}
                accessibilityRole="button"
                accessibilityLabel={`Editar ${e.title}`}
                style={({ pressed }) => [styles.itemDoDia, pressed && { backgroundColor: colors.surfaceHigh }]}
              >
                {/* Já passou: apagado (a cor some junto). */}
                <View style={[styles.barraDoDia, { backgroundColor: passou ? colors.outlineVariant : corNaTela(e, colors) }]} />
                <View style={styles.texts}>
                  <Txt variant="bodyMedium" color={passou ? colors.onSurfaceMuted : colors.onSurface} numberOfLines={1}>
                    {e.title}
                  </Txt>
                  <View style={styles.horaDoDia}>
                    <Ionicons name="time-outline" size={13} color={colors.onSurfaceMuted} />
                    <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
                      {e.time ?? 'Dia todo'} · {EVENT_LABEL[e.type] ?? e.type}
                    </Txt>
                  </View>
                </View>
                {e.repeat === 'diaria' && diaDoCartao <= hoje && (
                  <Pressable
                    onPress={() => alternarFeito(e)}
                    hitSlop={8}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: feitosDoDia.has(e.id) }}
                    accessibilityLabel={`${e.title} feito`}
                    style={styles.feito}
                  >
                    <Ionicons
                      name={feitosDoDia.has(e.id) ? 'checkbox' : 'square-outline'}
                      size={24}
                      color={feitosDoDia.has(e.id) ? colors.success : colors.onSurfaceMuted}
                    />
                  </Pressable>
                )}
              </Pressable>
            );
          })}
        </Card>

        {aoNovo ? (
          escolhendoNovo ? (
            <View style={styles.novos}>
              {(
                [
                  ['Compromisso', () => setCriando(true)],
                  ['Tarefa', () => aoNovo('tarefa')],
                  ['Nota', () => aoNovo('nota')],
                ] as const
              ).map(([rotulo, abrir]) => (
                <Button
                  key={rotulo}
                  label={rotulo}
                  variant="secondary"
                  style={styles.novo}
                  onPress={() => {
                    animarLayout();
                    setEscolhendoNovo(false);
                    abrir();
                  }}
                />
              ))}
            </View>
          ) : (
            <Button
              label="Novo"
              icon="add"
              full
              onPress={() => {
                animarLayout();
                setEscolhendoNovo(true);
              }}
            />
          )
        ) : (
          <Button label="Novo compromisso" icon="add" full onPress={() => setCriando(true)} />
        )}

        {mesInteiro && (futuros.length === 0 ? (
          <Card>
            <EmptyState
              icon="calendar-clear-outline"
              title="Agenda livre"
              body="Nenhum compromisso daqui pra frente."
              actionLabel="Marcar algo"
              onAction={() => setCriando(true)}
            />
          </Card>
        ) : (
          // Igual às categorias do Gráfico: uma lista só, uma linha por mês;
          // tocar abre os itens logo embaixo, recuados e com um fio na
          // lateral. Um mês aberto por vez — o primeiro, ao entrar.
          <Card>
            {meses.map(([mes, dias], indice) => {
              const aberto = mesAberto === undefined ? indice === 0 : mesAberto === mes;
              // Ano novo na lista (só nos que vieram pelo "Ver mais"): um
              // rótulo com o ano antes do primeiro mês dele.
              const anoDoMes = Number(mes.slice(0, 4));
              const comecaAno =
                anoDoMes > anoAtual && (indice === 0 || meses[indice - 1][0].slice(0, 4) !== mes.slice(0, 4));
              const nEventos = dias.reduce((n, [, itens]) => n + itens.length, 0);
              const nFeriados = dias.filter(([data]) => feriadoDoDia.has(data)).length;
              const resumo = [
                nEventos > 0 && `${nEventos} ${nEventos === 1 ? 'compromisso' : 'compromissos'}`,
                nFeriados > 0 && `${nFeriados} ${nFeriados === 1 ? 'feriado' : 'feriados'}`,
              ]
                .filter(Boolean)
                .join(' · ') || 'Nada marcado';
              return (
                <View key={mes}>
                  {comecaAno && (
                    <Txt variant="caption" color={colors.onSurfaceMuted} style={styles.rotuloAno}>
                      {anoDoMes}
                    </Txt>
                  )}
                  <Pressable
                    onPress={() => alternarMes(mes, aberto)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: aberto }}
                    style={styles.linhaMes}
                  >
                    {/* Sem bolinha: no Gráfico ela diz a categoria, mas aqui
                        todo mês teria a mesma — cor que não distingue nada. */}
                    <Txt variant="bodyMedium" style={styles.flex}>
                      {nomeDoMes(mes, hoje)}
                    </Txt>
                    <Txt variant="caption" color={colors.onSurfaceMuted}>
                      {resumo}
                    </Txt>
                    <Ionicons name={aberto ? 'chevron-up' : 'chevron-down'} size={16} color={colors.onSurfaceMuted} />
                  </Pressable>

                  {aberto && (
                    <View style={styles.itensMes}>
                      {dias.length === 0 && (
                        <Txt variant="caption" color={colors.onSurfaceMuted} style={styles.vazioMes}>
                          Nada marcado neste mês.
                        </Txt>
                      )}
                      {(() => {
                        // Linha do tempo: cada bolinha liga na do item de baixo
                        // por um traço da cor dela (o desenho do dono). O traço
                        // de cima vem da cor do item anterior, o de baixo é a
                        // do próprio item; o primeiro e o último ficam abertos.
                        const linhas: { key: string; cor: string; corpo: React.ReactNode }[] = [];
                        for (const [data, itens] of dias) {
                          const dia = `${Number(data.slice(8, 10))}/${Number(data.slice(5, 7))}`;
                          const feriado = feriadoDoDia.get(data);
                          if (feriado) {
                            linhas.push({
                              key: `f-${data}`,
                              cor: feriado.tipo === 'facultativo' ? colors.outline : colors.primary,
                              corpo: (
                                <>
                                  <View style={styles.flex}>
                                    <Txt variant="callout" numberOfLines={1}>
                                      {feriado.nome}
                                    </Txt>
                                    <Txt variant="caption" color={colors.onSurfaceMuted}>
                                      {TIPO_DE_FERIADO_LABEL[feriado.tipo]}
                                    </Txt>
                                  </View>
                                  <Txt variant="caption" color={colors.onSurfaceMuted}>
                                    {dia}
                                  </Txt>
                                  <Ionicons name="flag-outline" size={16} color={colors.onSurfaceMuted} />
                                </>
                              ),
                            });
                          }
                          for (const e of itens) {
                            linhas.push({
                              key: `${e.id}-${data}`,
                              cor: corNaTela(e, colors),
                              corpo: (
                                <>
                                  <Pressable
                                    style={styles.flex}
                                    onPress={() => setEditando(events.find((x) => x.id === e.id) ?? e)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Editar ${e.title}`}
                                  >
                                    <Txt variant="callout" numberOfLines={1}>
                                      {e.title}
                                    </Txt>
                                    <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
                                      {EVENT_LABEL[e.type] ?? e.type}
                                      {e.time ? ` · ${e.time}` : ''}
                                      {e.repeat && e.repeat !== 'nenhum' ? ` · ${REPEAT_LABEL[e.repeat].toLowerCase()}` : ''}
                                    </Txt>
                                  </Pressable>
                                  <Txt variant="caption" color={colors.onSurfaceMuted}>
                                    {dia}
                                  </Txt>
                                  <Pressable
                                    onPress={() => remove(e)}
                                    hitSlop={12}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Excluir ${e.title}`}
                                  >
                                    <Ionicons name="trash-outline" size={16} color={colors.onSurfaceMuted} />
                                  </Pressable>
                                </>
                              ),
                            });
                          }
                        }
                        return linhas.map((l, i) => (
                          <View key={l.key} style={styles.itemMes}>
                            <View style={styles.trilho}>
                              <View
                                style={[
                                  styles.traco,
                                  { backgroundColor: i > 0 ? linhas[i - 1].cor : 'transparent' },
                                ]}
                              />
                              <View style={[styles.bolinha, { backgroundColor: l.cor }]} />
                              <View
                                style={[
                                  styles.traco,
                                  { backgroundColor: i < linhas.length - 1 ? l.cor : 'transparent' },
                                ]}
                              />
                            </View>
                            {l.corpo}
                          </View>
                        ));
                      })()}
                    </View>
                  )}
                </View>
              );
            })}

            {/* Ano aberto pelo "Ver mais" sem nada marcado: diz, em vez de
                o toque parecer não ter feito nada. */}
            {Array.from({ length: qtdAnos - 1 }, (_, i) => anoAtual + 1 + i)
                .filter((a) => !meses.some(([m]) => m.startsWith(String(a))))
                .map((a) => (
                  <View key={a}>
                    <Txt variant="caption" color={colors.onSurfaceMuted} style={styles.rotuloAno}>
                      {a}
                    </Txt>
                    <Txt variant="caption" color={colors.onSurfaceMuted} style={styles.linhaMes}>
                      Nada marcado em {a}.
                    </Txt>
                  </View>
                ))}

            {qtdAnos < 4 && (
              <Pressable onPress={verMais} accessibilityRole="button" style={styles.verMais}>
                <Txt variant="bodyMedium" color={colors.primaryText}>
                  Ver mais · {ultimoAno + 1}
                </Txt>
                <Ionicons name="chevron-down" size={16} color={colors.primaryText} />
              </Pressable>
            )}
          </Card>
        ))}

        {mesInteiro && passados.length > 0 && (
          <View style={styles.group}>
            <SectionLabel>Já passou</SectionLabel>
            <Card padded={false}>
              {passados.slice(0, 10).map((e, i) => (
                <View key={e.id}>
                  {i > 0 && <View style={styles.divider} />}
                  <View style={styles.row}>
                    <View style={[styles.rail, { backgroundColor: colors.outlineVariant }]} />
                    <View style={styles.texts}>
                      <Txt variant="bodyMedium" color={colors.onSurfaceMuted} numberOfLines={1}>
                        {e.title}
                      </Txt>
                      <Txt variant="caption" color={colors.onSurfaceMuted}>
                        {humanDate(e.date)}
                      </Txt>
                    </View>
                  </View>
                </View>
              ))}
            </Card>
          </View>
        )}

        {embaixo}
      </Screen>

      <EscolherLocal
        visivel={pedindoLocal}
        motivo="Pra mostrar os feriados da sua cidade e do seu estado. Dá pra trocar depois, no Perfil."
        onFechar={() => setPedindoLocal(false)}
        onEscolher={async (c) => {
          setLocal(await salvarLocal({ ibge: c.ibge, feriados: true }));
          setPedindoLocal(false);
        }}
      />

      <EventSheet
        visible={criando || editando !== null}
        editando={editando}
        eventos={events}
        onClose={() => {
          setCriando(false);
          setEditando(null);
        }}
        onSave={save}
      />
    </>
  );
}


const NOME_DA_COR: Record<CorDeEvento, string> = {
  blue: 'Azul',
  teal: 'Petróleo',
  violet: 'Violeta',
  pink: 'Rosa',
  green: 'Verde',
  danger: 'Vermelho',
};

function EventSheet({
  visible,
  editando,
  eventos,
  onClose,
  onSave,
}: {
  visible: boolean;
  /** Com um compromisso, a folha abre preenchida e salva por cima dele. */
  editando: AppEvent | null;
  /** Os já marcados: é deles que sai a cor que o tipo já usa. */
  eventos: AppEvent[];
  onClose: () => void;
  onSave: (draft: Omit<AppEvent, 'id'>, corPraTodos: boolean) => void;
}) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const teclado = useAlturaTeclado();
  const [title, setTitle] = useState('');
  // Nada vem escolhido: a seção de cor aparece só DEPOIS do tipo, e com um
  // tipo pré-selecionado ela apareceria de cara — a ordem que se pediu se
  // perderia logo no primeiro desenho da tela.
  const [type, setType] = useState<EventType>('');
  // Tipo escrito à mão, quando nenhum dos sugeridos serve.
  const [outroTipo, setOutroTipo] = useState('');
  const [cor, setCor] = useState<CorDeEvento>('blue');
  // Vale pra série toda daquele tipo, e não só pra este compromisso.
  const [corPraTodos, setCorPraTodos] = useState(false);
  // A lista de cores só abre quando o tipo ainda não tem cor, ou quando você
  // pede pra trocar. Antes ela abria sempre, e cada "Reunião" nova perguntava
  // de novo a cor que as outras reuniões já tinham.
  const [escolhendoCor, setEscolhendoCor] = useState(true);
  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState('');
  const [repeat, setRepeat] = useState<EventRepeat>('nenhum');

  const ehOutro = outroTipo !== '';
  const ehMensal = REPETICOES_MENSAIS.includes(repeat);
  const tipoFinal = ehOutro ? outroTipo.trim() : type;

  // A cor que este tipo já usa nos outros compromissos (fora o editado).
  const corLembrada = tipoFinal ? corDoTipo(eventos, tipoFinal, editando?.id) : null;

  const reset = () => {
    setTitle('');
    setType('');
    setOutroTipo('');
    setCor('blue');
    setCorPraTodos(false);
    setEscolhendoCor(true);
    setDate(todayISO());
    setTime('');
    setRepeat('nenhum');
  };

  // Abrir pra editar preenche a folha com o compromisso.
  useEffect(() => {
    if (!visible || !editando) return;
    setTitle(editando.title);
    if ((EVENT_TYPES as string[]).includes(editando.type)) {
      setType(editando.type);
      setOutroTipo('');
    } else {
      setType('');
      setOutroTipo(editando.type);
    }
    setCor(nomeDaCor(editando.color) ?? corPadraoDoTipo(editando.type));
    setEscolhendoCor(false);
    setCorPraTodos(false);
    setDate(editando.date);
    setTime(editando.time ?? '');
    setRepeat(editando.repeat ?? 'nenhum');
  }, [visible, editando]);

  // Escolheu o tipo: a cor vem junto. Se o tipo já tem cor, ela é usada sem
  // perguntar; se não tem, a lista abre com a cor padrão do tipo marcada.
  function aplicarCorDoTipo(tipo: string) {
    if (!tipo.trim()) return;
    const lembrada = corDoTipo(eventos, tipo, editando?.id);
    setCor(lembrada ?? corPadraoDoTipo(tipo));
    setEscolhendoCor(!lembrada);
    setCorPraTodos(false);
  }

  const fechar = () => {
    reset();
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={fechar}>
      <Pressable style={styles.backdrop} onPress={fechar} accessibilityLabel="Fechar" />
      <View style={[styles.sheet, { paddingBottom: teclado + spacing.xxl }]}>
        <View style={styles.grabber} />
        {/* O conteúdo rola.
            
            A folha cresceu com a grade do calendário dentro, e folha que não
            rola simplesmente esconde o que não coube — foi o que fazia o campo
            de horário ficar inalcançável atrás do teclado. `maxHeight` impede
            que ela tome a tela inteira, e `keyboardShouldPersistTaps` deixa
            tocar num chip sem precisar fechar o teclado antes. */}
        <ScrollView
          contentContainerStyle={styles.conteudo}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
        <Txt variant="title">{editando ? 'Editar compromisso' : 'Novo compromisso'}</Txt>

        <Input
          label="O quê?"
          placeholder="Ex.: Reunião semanal"
          value={title}
          onChangeText={setTitle}
          autoFocus={!editando}
        />

        <View style={styles.field}>
          <Txt variant="caption" color={colors.onSurfaceVariant}>
            Tipo
          </Txt>
          {/* Sem bolinha: a cor agora é escolhida embaixo, e uma bolinha por
              tipo dizia uma cor que não era a que ia valer. Duas cores pro
              mesmo compromisso, uma delas mentindo. */}
          <View style={styles.chips}>
            {EVENT_TYPES.map((t) => (
              <Chip
                key={t}
                label={EVENT_LABEL[t]}
                selected={type === t && !ehOutro}
                onPress={() => {
                  setType(t);
                  setOutroTipo('');
                  aplicarCorDoTipo(t);
                }}
              />
            ))}
            <Chip
              label="Outro"
              selected={ehOutro}
              onPress={() => {
                setOutroTipo(outroTipo || ' ');
                setType('');
              }}
            />
          </View>

          {ehOutro && (
            <Input
              placeholder="Ex.: dentista, aniversário, viagem"
              value={outroTipo.trim()}
              onChangeText={(t) => {
                setOutroTipo(t);
                aplicarCorDoTipo(t);
              }}
              autoFocus
            />
          )}
        </View>

        {!!tipoFinal && (
          <View style={styles.field}>
            <Txt variant="caption" color={colors.onSurfaceVariant}>
              Cor de "{EVENT_LABEL[tipoFinal] ?? tipoFinal}"
            </Txt>

            {!escolhendoCor ? (
              // O tipo já tem cor: mostra qual e segue, com a troca a um toque.
              <Pressable
                onPress={() => setEscolhendoCor(true)}
                accessibilityRole="button"
                accessibilityLabel="Trocar a cor"
                style={styles.linhaCor}
              >
                <View style={[styles.amostra, { backgroundColor: colors[cor] }]} />
                <View style={styles.flex}>
                  <Txt variant="bodyMedium">{NOME_DA_COR[cor]}</Txt>
                  {corLembrada === cor && (
                    <Txt variant="caption" color={colors.onSurfaceMuted}>
                      A mesma dos outros "{EVENT_LABEL[tipoFinal] ?? tipoFinal}"
                    </Txt>
                  )}
                </View>
                <Txt variant="caption" color={colors.primaryText}>
                  Trocar
                </Txt>
              </Pressable>
            ) : (
              <>
                {/* Em lista, e não numa fileira de bolinhas: bolinha sem nome
                    obriga a adivinhar qual é qual, e numa fileira que rola as
                    últimas ficam fora da tela. */}
                {CORES_DE_EVENTO.map((nome) => (
                  <Pressable
                    key={nome}
                    onPress={() => {
                      setCor(nome);
                      // Trocar a cor de um tipo que já tinha outra é, quase
                      // sempre, querer trocar de todos: já vem marcado.
                      if (corLembrada && nome !== corLembrada) setCorPraTodos(true);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: cor === nome }}
                    style={[styles.linhaCor, cor === nome && styles.linhaCorAtiva]}
                  >
                    <View style={[styles.amostra, { backgroundColor: colors[nome] }]} />
                    <Txt variant="bodyMedium" style={styles.flex}>
                      {NOME_DA_COR[nome]}
                    </Txt>
                    {cor === nome && <Ionicons name="checkmark" size={18} color={colors.primary} />}
                  </Pressable>
                ))}
              </>
            )}

            {/* Só faz sentido quando há outros do mesmo tipo com outra cor. */}
            {corLembrada !== null && corLembrada !== cor && (
              <Pressable
                onPress={() => setCorPraTodos((v) => !v)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: corPraTodos }}
                style={styles.linhaCor}
              >
                <Ionicons
                  name={corPraTodos ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={corPraTodos ? colors.primary : colors.onSurfaceMuted}
                />
                <Txt variant="bodyMedium" style={styles.flex}>
                  Usar em todos os "{EVENT_LABEL[tipoFinal] ?? tipoFinal}"
                </Txt>
              </Pressable>
            )}
          </View>
        )}

        <View style={styles.field}>
          <Txt variant="caption" color={colors.onSurfaceVariant}>
            Quando
          </Txt>

          {/* Os atalhos de "hoje / amanhã / em uma semana" saíram: a grade faz
              o mesmo em um toque e faz também o que eles não faziam. Dois
              caminhos pra mesma escolha é um a mais. */}
          <Calendario selecionado={date} onSelecionar={setDate} />

          <Txt variant="caption" color={colors.onSurfaceMuted}>
            {longDate(date)}
          </Txt>
        </View>

        <View style={styles.field}>
          <Txt variant="caption" color={colors.onSurfaceVariant}>
            Repetição
          </Txt>
          <View style={styles.chips}>
            {EVENT_REPEATS.map((r) => {
              // "Todo mês" acende também quando uma das variações dele está
              // escolhida — senão, ao abrir as opções, a linha de cima parecia
              // ter perdido a seleção.
              const ativo = r === 'mensal' ? ehMensal : repeat === r;
              return (
                <Chip
                  key={r}
                  label={rotuloDeRepeticao(r === 'mensal' ? 'mensal' : r, date)}
                  selected={ativo}
                  onPress={() => setRepeat(r)}
                />
              );
            })}
          </View>

          {/* As variações aparecem só depois de escolher mensal. Postas junto
              com as outras, seriam sete opções na tela e cinco delas raras. */}
          {ehMensal && (
            <View style={styles.chips}>
              {REPETICOES_MENSAIS.map((r) => (
                <Chip
                  key={r}
                  label={rotuloDeRepeticao(r, date)}
                  selected={repeat === r}
                  onPress={() => setRepeat(r)}
                />
              ))}
            </View>
          )}
        </View>

        <SeletorDeHora valor={time} onMudar={setTime} />

        </ScrollView>

        <View style={styles.actions}>
          <Button label="Cancelar" variant="secondary" onPress={fechar} style={styles.flex} />
          <Button
            label={editando ? 'Salvar' : 'Criar'}
            disabled={!title.trim() || !tipoFinal}
            onPress={() => {
              onSave(
                {
                  title: title.trim(),
                  type: tipoFinal,
                  date,
                  time: time.trim() || null,
                  repeat,
                  color: colors[cor],
                },
                corPraTodos,
              );
              reset();
            }}
            style={styles.flex}
          />
        </View>
      </View>
    </Modal>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  flex: { flex: 1 },
  legenda: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outlineVariant,
  },
  itemLegenda: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  amostraSublinhado: { flexDirection: 'row', gap: 2, width: 16, height: 3 },
  faixaLegenda: { flex: 1, borderRadius: 2 },
  amostraDia: { width: 16, height: 16, borderRadius: 5, borderWidth: 1.5, borderStyle: 'dashed' },
  cabecalhoDoDia: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  novos: { flexDirection: 'row', gap: spacing.sm },
  novo: { flex: 1 },
  feito: { width: 40, alignItems: 'center', justifyContent: 'center' },
  itemDoDia: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.md, paddingVertical: spacing.sm, minHeight: touch.min, borderRadius: radius.sm },
  barraDoDia: { width: 3, borderRadius: 2 },
  horaDoDia: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  group: { gap: spacing.sm },
  // Mesmas medidas da legenda de categorias do Gráfico (LinhaLegenda).
  linhaMes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touch.min,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: 10,
  },
  rotuloAno: { paddingHorizontal: spacing.sm, paddingTop: spacing.md, letterSpacing: 0.5 },
  verMais: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: touch.min,
  },
  bolinha: { width: 10, height: 10, borderRadius: 3 },
  // Sem `gap` entre os itens: o traço de um tem que encostar no do próximo.
  itensMes: { marginLeft: spacing.sm, marginBottom: spacing.sm },
  vazioMes: { paddingLeft: spacing.xl, paddingVertical: spacing.sm },
  itemMes: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touch.min + 8 },
  trilho: { width: 10, alignSelf: 'stretch', alignItems: 'center' },
  traco: { flex: 1, width: 2 },
  verOMes: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: touch.min,
    marginTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outlineVariant,
  },
  flagFeriados: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touch.min,
    marginTop: spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  rail: { width: 3, alignSelf: 'stretch', borderRadius: 2, minHeight: 36 },
  texts: { flex: 1, gap: 2 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant, marginLeft: spacing.lg },
  backdrop: { flex: 1, backgroundColor: colors.scrim },
  sheet: {
    // Nunca a tela inteira: o que fica atrás precisa continuar visível pra
    // folha parecer folha, e não outra tela.
    maxHeight: '88%',
    backgroundColor: colors.surfaceHighest,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    padding: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.outline, alignSelf: 'center' },
  conteudo: { gap: spacing.lg, paddingBottom: spacing.md },
  field: { gap: spacing.sm },
  amostra: { width: 20, height: 20, borderRadius: radius.pill },
  linhaCor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touch.min,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  linhaCorAtiva: { backgroundColor: colors.surfaceHigh },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.md },
});

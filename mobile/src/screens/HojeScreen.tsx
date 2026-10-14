import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { RootTabParamList } from '../navigation/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AvatarPerfil,
  Banner,
  BordaQueBrilha,
  BotaoMicrofone,
  Button,
  Loading,
  Screen,
  Txt,
} from '../components';
import { AneisDaHome } from '../components/AneisDaHome';
import { FaixaDaSemana } from '../components/FaixaDaSemana';
import { useComando } from '../components/ComandoRapido';
import { useResource } from '../data/useResource';
import {
  apiIsConfigured,
  getEvents,
  getExpenses,
  getFeriados,
  getHabits,
  getIncomes,
  getLocal,
  getTasks,
  getWorkoutLogs,
} from '../data/api';
import type { AppEvent, Expense, Habit, Income, Task, WorkoutLog } from '../data/types';
import { radius, spacing, useCores, useTema } from '../theme';
import type { Paleta } from '../theme/paletas';
import { addDays, todayISO, weekdayIndex } from '../lib/date';
import { expandir } from '../lib/recorrencia';
import { metaSemanal, treinosNaSemana } from '../lib/perfil';
import { aneisDaHome, type Anel } from '../lib/aneisDaHome';
import { descrever, interpretar } from '../lib/comandoVoz';
import { aoMudarOuvindo } from '../data/ouvindo';
import { SAIDA } from '../lib/movimento';
import { atualizarWidget } from '../widget/atualizarWidget';

type Props = BottomTabScreenProps<RootTabParamList, 'Home'>;

// A Home "O" (2.65.0), escolhida pelo dono nas prévias previas/home-o2.html e
// home-exemplos.html: a data em laranja, "boa tarde, gat" e "o que temos
// hoje?" em minúsculo, a foto; no meio o microfone grande dentro de um anel;
// quatro anéis só com número (tarefas, treino, agenda, financeiro); os
// próximos 7 dias sem título; e a borda que brilha nas laterais. Pouco texto:
// a explicação aparece quando a pessoa usa (o que o microfone entendeu).

interface Dados {
  tasks: Task[];
  habits: Habit[];
  events: AppEvent[];
  logs: WorkoutLog[];
  gastos: Expense[];
  entradas: Income[];
}

const VAZIO: Dados = { tasks: [], habits: [], events: [], logs: [], gastos: [], entradas: [] };

const buscar = async (): Promise<Dados> => {
  const mes = todayISO().slice(0, 7);
  const [tasks, habits, events, logs, gastos, entradas] = await Promise.all([
    getTasks(),
    getHabits(),
    getEvents(),
    getWorkoutLogs(),
    // o anel do Financeiro não pode derrubar a Home se essa parte falhar
    getExpenses(mes).catch(() => [] as Expense[]),
    getIncomes(mes).catch(() => [] as Income[]),
  ]);
  return { tasks, habits, events, logs, gastos, entradas };
};

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function saudacao(): string {
  const h = new Date().getHours();
  if (h < 5) return 'boa madrugada';
  if (h < 12) return 'bom dia';
  if (h < 18) return 'boa tarde';
  return 'boa noite';
}

function agoraHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const soma = (l: { amount: number }[]) => l.reduce((t, x) => t + (Number(x.amount) || 0), 0);

export function HojeScreen({ navigation }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const insets = useSafeAreaInsets();
  const { settings, valoresOcultos } = useTema();
  const hoje = todayISO();
  const agora = agoraHHMM();
  const { data, loading, refreshing, error, clearError, reload } = useResource(buscar, VAZIO);

  // ------------------------------------------------------------ feriados
  const [feriados, setFeriados] = useState<Set<string>>(new Set());
  useEffect(() => {
    let valendo = true;
    getLocal()
      .then((l) => (l?.feriados ? getFeriados(hoje, addDays(hoje, 6)) : []))
      .then((f) => valendo && setFeriados(new Set(f.filter((x) => x.tipo !== 'facultativo').map((x) => x.date))))
      .catch(() => {});
    return () => {
      valendo = false;
    };
  }, [hoje]);

  // ------------------------------------------------------------ os 7 dias
  // "Todo dia" (a rotina) fica fora da faixa e do anel da Agenda: mora no
  // widget "Rotina de hoje" e no cartão do dia da Agenda.
  const semana = useMemo(
    () => expandir(data.events.filter((e) => e.repeat !== 'diaria'), hoje, addDays(hoje, 6)),
    [data.events, hoje],
  );
  // o widget acompanha quando o app abre na Home
  useEffect(() => {
    if (!loading) atualizarWidget(data.events);
  }, [data.events, loading]);
  const [escolhido, setEscolhido] = useState(hoje);

  // ------------------------------------------------------------ anéis
  const aneis = useMemo(
    () =>
      aneisDaHome({
        tarefasDeHoje: data.tasks.filter((t) => t.dueDate === hoje),
        treinosNaSemana: treinosNaSemana(data.logs.map((l) => l.date), hoje),
        metaSemanal: metaSemanal(data.habits),
        compromissosDeHoje: semana.filter((e) => e.date === hoje),
        agora,
        gastosDoMes: soma(data.gastos.filter((g) => g.date <= hoje)),
        entradasDoMes: soma(data.entradas),
        valoresOcultos,
      }),
    [data, hoje, semana, agora, valoresOcultos],
  );
  const abrirAnel = (a: Anel) => {
    if (a.chave === 'tarefas') navigation.navigate('Tarefas');
    else if (a.chave === 'treino') navigation.navigate('Treino');
    else if (a.chave === 'agenda') navigation.navigate('Tarefas', { screen: 'Calendario', initial: false });
    else navigation.navigate('Financeiro');
  };

  // ------------------------------------------------------------ voz
  const [fala, setFala] = useState('');
  const [final, setFinal] = useState(false);
  const [feito, setFeito] = useState<string | null>(null);
  const intencao = final && fala.trim() ? interpretar(fala) : null;
  const limpar = () => {
    setFala('');
    setFinal(false);
  };
  const { executar, salvando } = useComando(() => {
    if (intencao) setFeito(descrever(intencao));
    limpar();
    reload();
  });
  useEffect(() => {
    if (!feito) return;
    const t = setTimeout(() => setFeito(null), 3200);
    return () => clearTimeout(t);
  }, [feito]);

  // o anel em volta do microfone acende enquanto ele ouve
  const aceso = useRef(new Animated.Value(0)).current;
  useEffect(
    () =>
      aoMudarOuvindo((ouvindo) => {
        Animated.timing(aceso, { toValue: ouvindo ? 1 : 0, duration: 400, easing: SAIDA, useNativeDriver: true }).start();
      }),
    [aceso],
  );

  // ------------------------------------------------------------ topo
  const quando = `${DIAS[weekdayIndex(hoje)]} · ${Number(hoje.slice(8))} ${MESES[Number(hoje.slice(5, 7)) - 1]}`;
  const nome = (settings.displayName ?? '').trim().split(/\s+/)[0]?.toLowerCase();

  if (loading) return <Screen><Loading /></Screen>;

  return (
    <View style={styles.tela}>
      <Screen style={{ paddingTop: insets.top + spacing.sm, flexGrow: 1 }} onRefresh={reload} refreshing={refreshing}>
        <View style={styles.topo}>
          <View style={styles.flex}>
            <Txt variant="overline" color={colors.primary}>
              {quando}
            </Txt>
            <Txt variant="display" numberOfLines={1} adjustsFontSizeToFit>
              {nome ? `${saudacao()}, ${nome}` : saudacao()}
            </Txt>
            <Txt variant="subheading" color={colors.onSurfaceMuted}>
              o que temos hoje?
            </Txt>
          </View>
          <AvatarPerfil size={52} />
        </View>

        {!apiIsConfigured && (
          <Banner tone="warning" message="Dados de exemplo — configure EXPO_PUBLIC_API_URL no .env pra usar a API de verdade." />
        )}
        {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

        <View style={styles.voz}>
          <View style={styles.anelDoMic}>
            <Animated.View style={[styles.anelAceso, { opacity: aceso }]} />
            <BotaoMicrofone
              grande
              onTexto={(t, f) => {
                setFeito(null);
                setFala(t);
                setFinal(f);
              }}
            />
          </View>

          {/* Lugar reservado do mesmo tamanho sempre: nada pula quando ele fala. */}
          <View style={styles.resposta}>
            {feito ? (
              <Txt variant="callout" color={colors.success} numberOfLines={2} style={styles.centro}>
                ✓ {feito}
              </Txt>
            ) : fala && !final ? (
              <Txt variant="callout" color={colors.onSurfaceMuted} numberOfLines={2} style={styles.centro}>
                “{fala}”
              </Txt>
            ) : final && intencao ? (
              <>
                <Txt variant="callout" color={colors.onSurfaceVariant} numberOfLines={2} style={styles.centro}>
                  {descrever(intencao)}
                </Txt>
                <View style={styles.botoes}>
                  <Button label="Cancelar" variant="secondary" onPress={limpar} style={styles.botao} />
                  <Button
                    label={intencao.tipo === 'remover' ? 'Tirar' : 'Criar'}
                    variant={intencao.tipo === 'remover' ? 'danger' : 'primary'}
                    loading={salvando}
                    onPress={() => executar(intencao)}
                    style={styles.botao}
                  />
                </View>
              </>
            ) : final && fala ? (
              <Txt variant="callout" color={colors.onSurfaceMuted} numberOfLines={2} style={styles.centro}>
                Não entendi “{fala}”.
              </Txt>
            ) : null}
          </View>
        </View>

        <AneisDaHome aneis={aneis} aoTocar={abrirAnel} />

        <FaixaDaSemana
          hoje={hoje}
          agora={agora}
          eventos={semana}
          feriados={feriados}
          escolhido={escolhido}
          aoEscolher={setEscolhido}
          aoNovo={() => navigation.navigate('Tarefas', { screen: 'Calendario', params: { novo: true }, initial: false })}
          aoAbrirMes={() => navigation.navigate('Tarefas', { screen: 'Calendario', initial: false })}
        />
      </Screen>
      {/* luzes nas laterais (2.64.0); por cima de tudo, sem pegar toque */}
      <BordaQueBrilha />
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    tela: { flex: 1 },
    flex: { flex: 1 },
    centro: { textAlign: 'center' },
    topo: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    voz: { flex: 1, minHeight: 300, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
    anelDoMic: {
      width: 184,
      height: 184,
      borderRadius: 92,
      borderWidth: 10,
      borderColor: colors.surfaceHigh,
      alignItems: 'center',
      justifyContent: 'center',
    },
    anelAceso: {
      position: 'absolute',
      top: -10,
      left: -10,
      right: -10,
      bottom: -10,
      borderRadius: 92,
      borderWidth: 10,
      borderColor: colors.primary,
    },
    resposta: { minHeight: 96, width: '100%', alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
    botoes: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'stretch' },
    botao: { flex: 1, borderRadius: radius.md },
  });

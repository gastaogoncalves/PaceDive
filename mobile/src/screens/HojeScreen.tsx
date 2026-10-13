import React, { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { RootTabParamList } from '../navigation/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AvatarPerfil,
  Banner,
  BordaQueBrilha,
  Button,
  Card,
  Checkbox,
  ComandoRapido,
  EmptyState,
  IconBadge,
  Loading,
  ResumoAcademia,
  Screen,
  SectionLabel,
  Txt,
} from '../components';
import { useResource } from '../data/useResource';
import {
  apiIsConfigured,
  getEvents,
  getExpenses,
  getHabits,
  getSettings,
  getTasks,
  getWorkoutLogs,
  apagarTreino,
  registrarTreino,
  updateTask,
} from '../data/api';
import type { AppEvent, Expense, Habit, Settings, Task, WorkoutDay, WorkoutLog } from '../data/types';
import { catColor, radius, spacing, useCores } from '../theme';
import { corNaTela } from '../lib/coresDeEvento';
import type { Paleta } from '../theme/paletas';
import {
  humanDate,
  isOverdue,
  longDate,
  money,
  todayISO,
  weekdayIndex,
} from '../lib/date';

type Props = BottomTabScreenProps<RootTabParamList, 'Home'>;

interface Dashboard {
  tasks: Task[];
  habits: Habit[];
  events: AppEvent[];
  expenses: Expense[];
  settings: Settings;
  logs: WorkoutLog[];
}

const EMPTY: Dashboard = { tasks: [], habits: [], events: [], expenses: [], settings: { monthlyBudget: 0, displayName: '', avatarUri: null, accentColor: null, theme: 'claro' }, logs: [] };

const fetchAll = async (): Promise<Dashboard> => {
  const [tasks, habits, events, expenses, settings, logs] = await Promise.all([
    getTasks(),
    getHabits(),
    getEvents(),
    getExpenses(),
    getSettings(),
    getWorkoutLogs(),
  ]);
  return { tasks, habits, events, expenses, settings, logs };
};

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Boa madrugada';
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

// A Home era um menu de 5 blocos — função que agora é do tab bar. Virou um
// resumo do dia: o que vence hoje, a rotina de hoje e o próximo compromisso.
// Nada de orçamento consumido: isso é assunto do Financeiro, e enquadrar gasto
// como progresso era o incentivo ao contrário.
export function HojeScreen({ navigation }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const insets = useSafeAreaInsets();
  const today = todayISO();
  const { data, loading, refreshing, error, clearError, reload, mutate } = useResource(fetchAll, EMPTY);

  const doToday = data.tasks.filter((t) => !t.done && (t.dueDate === today || isOverdue(t.dueDate, t.done)));
  const late = doToday.filter((t) => isOverdue(t.dueDate, t.done));
  const todayHabits = data.habits.filter((h) => h.days[weekdayIndex(today)]);
  const nextEvents = data.events.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);

  const toggle = useCallback(
    (task: Task) =>
      mutate(
        (prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)) }),
        () => updateTask(task.id, { done: !task.done }),
      ),
    [mutate],
  );

  if (loading) return <Screen><Loading /></Screen>;

  return (
    <View style={styles.tela}>
    <Screen style={{ paddingTop: insets.top + spacing.sm }} onRefresh={reload} refreshing={refreshing}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Txt variant="caption" color={colors.onSurfaceMuted}>
            {greeting()}
          </Txt>
          {/* A data é o título desta tela, então vai na cor da marca. Com 28px
              em negrito ela é texto grande, e o laranja vivo passa. A saudação
              acima fica no cinza: em 12px o mesmo laranja mede 3,36:1, que é
              abaixo do que se lê com conforto — dois laranjas diferentes,
              empilhados, também pareceriam engano. */}
          <Txt variant="display" color={colors.primary}>
            {longDate(today)}
          </Txt>
        </View>
        {/* O MESMO avatar do cabeçalho das outras telas. Aqui existia uma
            cópia que só desenhava as iniciais e nunca lia a foto — por isso a
            foto de perfil aparecia em todo lugar menos na Home. */}
        <AvatarPerfil size={44} />
      </View>

      {!apiIsConfigured && (
        <Banner
          tone="warning"
          message="Dados de exemplo — configure EXPO_PUBLIC_API_URL no .env pra usar a API de verdade."
        />
      )}
      {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

      <ComandoRapido onCriado={reload} />

      {/* ---------------------------------------------------------- tarefas */}
      <SectionLabel
        right={
          <Pressable onPress={() => navigation.navigate('Tarefas')} hitSlop={10}>
            <Txt variant="caption" color={colors.primaryText}>
              Ver todas
            </Txt>
          </Pressable>
        }
      >
        Pra hoje
      </SectionLabel>

      <Card>
        {doToday.length === 0 ? (
          <EmptyState
            icon="checkmark-done-outline"
            title="Nada vencendo hoje"
            body="Sem tarefas com prazo pra hoje nem atrasadas."
          />
        ) : (
          <View style={styles.list}>
            {late.length > 0 && (
              <Txt variant="caption" color={colors.danger}>
                {late.length} {late.length === 1 ? 'atrasada' : 'atrasadas'}
              </Txt>
            )}
            {doToday.map((t) => (
              <View key={t.id} style={styles.taskRow}>
                <Checkbox checked={t.done} onToggle={() => toggle(t)} label={t.title} />
                <View style={styles.taskText}>
                  <Txt variant="bodyMedium" numberOfLines={2}>
                    {t.title}
                  </Txt>
                  <View style={styles.metaRow}>
                    <View style={[styles.dot, { backgroundColor: catColor(colors)[t.category] }]} />
                    <Txt
                      variant="caption"
                      color={isOverdue(t.dueDate, t.done) ? colors.danger : colors.onSurfaceMuted}
                    >
                      {t.dueDate ? humanDate(t.dueDate) : 'Sem prazo'}
                    </Txt>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </Card>

      {/* ----------------------------------------------------------- agenda */}
      <SectionLabel
        right={
          <Pressable onPress={() => navigation.navigate('Tarefas', { screen: 'Calendario', initial: false })} hitSlop={10}>
            <Txt variant="caption" color={colors.primaryText}>
              Calendário
            </Txt>
          </Pressable>
        }
      >
        A seguir
      </SectionLabel>

      <Card>
        {nextEvents.length === 0 ? (
          <EmptyState icon="calendar-clear-outline" title="Agenda vazia" body="Nenhum compromisso marcado." />
        ) : (
          <View style={styles.list}>
            {nextEvents.map((e) => (
              <View key={e.id} style={styles.eventRow}>
                <View style={[styles.rail, { backgroundColor: corNaTela(e, colors) }]} />
                <View style={styles.taskText}>
                  <Txt variant="bodyMedium" numberOfLines={1}>
                    {e.title}
                  </Txt>
                  <Txt variant="caption" color={colors.onSurfaceMuted}>
                    {humanDate(e.date)}
                    {e.time ? ` · ${e.time}` : ''}
                  </Txt>
                </View>
              </View>
            ))}
          </View>
        )}
      </Card>

      {/* --------------------------------------------------------- academia */}
      <SectionLabel>Academia</SectionLabel>
      <ResumoAcademia
        logs={data.logs}
        onRegistrar={async (day: WorkoutDay, data?: string) => {
          try {
            const log = await registrarTreino(day, data);
            mutate((prev) => ({ ...prev, logs: [log, ...prev.logs] }), async () => {});
          } catch {
            reload();
          }
        }}
        onApagar={(id) =>
          mutate(
            (prev) => ({ ...prev, logs: prev.logs.filter((l) => l.id !== id) }),
            () => apagarTreino(id),
          )
        }
        onAbrir={() => navigation.navigate('Treino')}
      />

      <Button
        label="Nova tarefa"
        icon="add"
        variant="secondary"
        full
        onPress={() => navigation.navigate('Tarefas')}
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
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.md },
  headerText: { flex: 1, gap: 2 },
  list: { gap: spacing.md },
  taskRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  taskText: { flex: 1, gap: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  habitPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.surfaceHigh,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rail: { width: 3, alignSelf: 'stretch', borderRadius: 2, minHeight: 34 },
  progress: { marginTop: spacing.md, marginBottom: spacing.sm },
});

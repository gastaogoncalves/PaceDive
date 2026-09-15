import React, { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Banner,
  Button,
  Card,
  Checkbox,
  ComandoRapido,
  EmptyState,
  IconBadge,
  Loading,
  ProgressBar,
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
  updateTask,
} from '../data/api';
import type { AppEvent, Expense, Habit, Settings, Task } from '../data/types';
import { catColor, colors, eventColor, radius, spacing } from '../theme';
import {
  humanDate,
  isOverdue,
  longDate,
  money,
  todayISO,
  weekdayIndex,
} from '../lib/date';

type Props = BottomTabScreenProps<any>;

interface Dashboard {
  tasks: Task[];
  habits: Habit[];
  events: AppEvent[];
  expenses: Expense[];
  settings: Settings;
}

const EMPTY: Dashboard = { tasks: [], habits: [], events: [], expenses: [], settings: { monthlyBudget: 0, displayName: '', avatarUri: null, accentColor: null, theme: 'escuro' } };

const fetchAll = async (): Promise<Dashboard> => {
  const [tasks, habits, events, expenses, settings] = await Promise.all([
    getTasks(),
    getHabits(),
    getEvents(),
    getExpenses(),
    getSettings(),
  ]);
  return { tasks, habits, events, expenses, settings };
};

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Boa madrugada';
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

// A Home era um menu de 5 blocos — função que agora é do tab bar. Virou um
// resumo do dia: o que vence hoje, a rotina de hoje, o próximo compromisso
// e quanto do orçamento já foi.
export function HojeScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const today = todayISO();
  const { data, loading, refreshing, error, clearError, reload, mutate } = useResource(fetchAll, EMPTY);

  const doToday = data.tasks.filter((t) => !t.done && (t.dueDate === today || isOverdue(t.dueDate, t.done)));
  const late = doToday.filter((t) => isOverdue(t.dueDate, t.done));
  const todayHabits = data.habits.filter((h) => h.days[weekdayIndex(today)]);
  const nextEvents = data.events.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  const spent = data.expenses.reduce((s, e) => s + e.amount, 0);
  const budget = data.settings.monthlyBudget || 0;
  const overBudget = budget > 0 && spent > budget;

  const toggle = useCallback(
    (task: Task) =>
      mutate(
        (prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)) }),
        () => updateTask(task.id, { done: !task.done }),
      ),
    [mutate],
  );

  if (loading) return <Screen><Loading /></Screen>;

  const initials = (data.settings.displayName || 'Você')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <Screen style={{ paddingTop: insets.top + spacing.sm }} onRefresh={reload} refreshing={refreshing}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Txt variant="caption" color={colors.onSurfaceMuted}>
            {greeting()}
          </Txt>
          <Txt variant="display">{longDate(today)}</Txt>
        </View>
        <Pressable
          onPress={() => navigation.navigate('Mais', { screen: 'Perfil' })}
          accessibilityRole="button"
          accessibilityLabel="Abrir perfil"
          style={styles.avatar}
        >
          <Txt variant="caption" color={colors.onPrimary}>
            {initials}
          </Txt>
        </Pressable>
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
            <Txt variant="caption" color={colors.primary}>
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
                    <View style={[styles.dot, { backgroundColor: catColor[t.category] }]} />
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

      {/* ----------------------------------------------------------- rotina */}
      <SectionLabel
        right={
          <Pressable onPress={() => navigation.navigate('Rotina')} hitSlop={10}>
            <Txt variant="caption" color={colors.primary}>
              Abrir
            </Txt>
          </Pressable>
        }
      >
        Rotina de hoje
      </SectionLabel>

      <Card>
        {todayHabits.length === 0 ? (
          <EmptyState
            icon="bed-outline"
            title="Dia livre"
            body="Nenhum hábito marcado pra hoje na sua rotina."
            actionLabel="Montar rotina"
            onAction={() => navigation.navigate('Rotina')}
          />
        ) : (
          <View style={styles.chipWrap}>
            {todayHabits.map((h) => (
              <View key={h.id} style={styles.habitPill}>
                <Ionicons name="ellipse" size={8} color={colors.orange} />
                <Txt variant="callout" color={colors.onSurfaceVariant}>
                  {h.name}
                </Txt>
              </View>
            ))}
          </View>
        )}
      </Card>

      {/* ----------------------------------------------------------- agenda */}
      <SectionLabel
        right={
          <Pressable onPress={() => navigation.navigate('Mais', { screen: 'Calendario' })} hitSlop={10}>
            <Txt variant="caption" color={colors.primary}>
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
                <View style={[styles.rail, { backgroundColor: eventColor[e.type] }]} />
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

      {/* ------------------------------------------------------- financeiro */}
      <SectionLabel
        right={
          <Pressable onPress={() => navigation.navigate('Financeiro')} hitSlop={10}>
            <Txt variant="caption" color={colors.primary}>
              Detalhar
            </Txt>
          </Pressable>
        }
      >
        Este mês
      </SectionLabel>

      <Card>
        <View style={styles.budgetHead}>
          <IconBadge icon="wallet-outline" color={colors.green} size={36} />
          <View style={styles.taskText}>
            <Txt variant="numericLarge" color={overBudget ? colors.danger : colors.onSurface}>
              {money(spent)}
            </Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              de {money(budget)} de orçamento
            </Txt>
          </View>
        </View>
        <View style={styles.progress}>
          <ProgressBar
            value={budget > 0 ? spent / budget : 0}
            color={overBudget ? colors.danger : colors.green}
            label={`Gasto do mês: ${money(spent)} de ${money(budget)}`}
          />
        </View>
        {overBudget && (
          <Txt variant="caption" color={colors.danger}>
            Você passou {money(spent - budget)} do orçamento.
          </Txt>
        )}
      </Card>

      <Button
        label="Nova tarefa"
        icon="add"
        variant="secondary"
        full
        onPress={() => navigation.navigate('Tarefas')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.md },
  headerText: { flex: 1, gap: 2 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  budgetHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  progress: { marginTop: spacing.md, marginBottom: spacing.sm },
});

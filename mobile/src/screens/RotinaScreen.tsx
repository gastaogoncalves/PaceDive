import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import {
  Banner,
  Button,
  Card,
  IconBadge,
  EmptyState,
  Input,
  Loading,
  Screen,
  SectionLabel,
  Txt,
} from '../components';
import { useResource } from '../data/useResource';
import { apiIsConfigured, createHabit, deleteHabit, getHabits, getTimings, updateHabit } from '../data/api';
import type { Habit } from '../data/types';
import { lerCronometro } from '../data/cronometroSalvo';
import type { Cronometro } from '../lib/contador';
import { radius, spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { WEEKDAYS_FULL, WEEKDAYS_SHORT, todayISO, weekdayIndex } from '../lib/date';
import type { RotinaStackParamList } from '../navigation/types';
import { Alerta as Alert } from '../components';

type Props = NativeStackScreenProps<RotinaStackParamList, 'RotinaHome'>;

export function RotinaScreen({ navigation }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);

  // Um contador ligado aparece aqui mesmo com a tela dele fechada — é fácil
  // esquecer que ele está rodando. Relido a cada volta pra esta aba.
  const [contando, setContando] = useState<Cronometro | null>(null);

  // O contador só aparece quando o servidor já tem onde guardar os tempos (a
  // tabela `timings`, criada pelo `npm run db:push`). Sem ela, a entrada fica
  // escondida em vez de levar a uma tela que não consegue salvar — e aparece
  // sozinha no dia em que a tabela existir, sem publicar nada de novo.
  const [contadorPronto, setContadorPronto] = useState(false);
  useFocusEffect(
    useCallback(() => {
      lerCronometro().then((c) => setContando(c && c.rodandoDesde !== null ? c : null));
      getTimings()
        .then(() => setContadorPronto(true))
        .catch(() => setContadorPronto(false));
    }, []),
  );
  const { data: habits, loading, refreshing, error, clearError, reload, mutate } = useResource(
    getHabits,
    [] as Habit[],
  );
  const [novo, setNovo] = useState('');
  const hoje = weekdayIndex(todayISO());

  const toggleDay = useCallback(
    (habit: Habit, day: number) => {
      Haptics.selectionAsync().catch(() => {});
      const days = habit.days.map((v, i) => (i === day ? !v : v));
      mutate(
        (prev) => prev.map((h) => (h.id === habit.id ? { ...h, days } : h)),
        () => updateHabit(habit.id, { days }),
      );
    },
    [mutate],
  );

  const remove = useCallback(
    (habit: Habit) => {
      Alert.alert('Remover hábito', `"${habit.name}" sai da sua rotina.`, [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover',
          style: 'destructive',
          onPress: () =>
            mutate(
              (prev) => prev.filter((h) => h.id !== habit.id),
              () => deleteHabit(habit.id),
            ),
        },
      ]);
    },
    [mutate],
  );

  const add = useCallback(async () => {
    const name = novo.trim();
    if (!name) return;
    setNovo('');
    try {
      const created = await createHabit({ name, days: Array(7).fill(false) });
      mutate((prev) => [...prev, created], async () => {});
    } catch (e) {
      Alert.alert('Não consegui criar', e instanceof Error ? e.message : 'Tente de novo.');
    }
  }, [novo, mutate]);

  if (loading) return <Screen><Loading /></Screen>;

  const doDia = habits.filter((h) => h.days[hoje]);

  return (
    <Screen onRefresh={reload} refreshing={refreshing}>
      {!apiIsConfigured && (
        <Banner tone="warning" message="Dados de exemplo — configure EXPO_PUBLIC_API_URL no .env." />
      )}
      {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

      <Card>
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          {WEEKDAYS_FULL[hoje].toUpperCase()}
        </Txt>
        <Txt variant="title" style={{ marginTop: 2 }}>
          {doDia.length === 0
            ? 'Dia livre'
            : `${doDia.length} ${doDia.length === 1 ? 'hábito' : 'hábitos'} hoje`}
        </Txt>
        {doDia.length > 0 && (
          <Txt variant="callout" color={colors.onSurfaceVariant} style={{ marginTop: spacing.xs }}>
            {doDia.map((h) => h.name).join(' · ')}
          </Txt>
        )}
      </Card>

      <Card padded={false}>
        <Pressable
          style={({ pressed }) => [styles.treinoRow, pressed && { backgroundColor: colors.surfaceHigh }]}
          onPress={() => navigation.navigate('Treino')}
          accessibilityRole="button"
          accessibilityLabel="Abrir treino da academia"
        >
          <IconBadge icon="barbell-outline" color={colors.pink} size={38} />
          <View style={styles.flex}>
            <Txt variant="bodyMedium">Treino</Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              Push · Pull · Legs, com animação de cada exercício
            </Txt>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceMuted} />
        </Pressable>
        {(contadorPronto || contando) && <View style={styles.divisor} />}
        {(contadorPronto || contando) && (
          <Pressable
            style={({ pressed }) => [styles.treinoRow, pressed && { backgroundColor: colors.surfaceHigh }]}
            onPress={() => navigation.navigate('Contador')}
            accessibilityRole="button"
            accessibilityLabel="Abrir contador de tempo"
          >
            <IconBadge icon="stopwatch-outline" color={colors.teal} size={38} />
            <View style={styles.flex}>
              <Txt variant="bodyMedium">Contador</Txt>
              <Txt variant="caption" color={contando ? colors.primaryText : colors.onSurfaceMuted}>
                {contando
                  ? `Contando agora${contando.rotulo ? `: ${contando.rotulo}` : ''}`
                  : 'Quanto tempo leva ir a um lugar ou fazer algo'}
              </Txt>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceMuted} />
          </Pressable>
        )}
      </Card>

      <SectionLabel>Semana</SectionLabel>

      {habits.length === 0 ? (
        <Card>
          <EmptyState
            icon="barbell-outline"
            title="Sua rotina está vazia"
            body="Adicione um hábito abaixo e marque em quais dias da semana ele acontece."
          />
        </Card>
      ) : (
        habits.map((habit) => (
          <Card key={habit.id}>
            <View style={styles.habitHead}>
              <Txt variant="subheading" style={styles.flex} numberOfLines={1}>
                {habit.name}
              </Txt>
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                {habit.days.filter(Boolean).length}x
              </Txt>
              <Pressable
                onPress={() => remove(habit)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={`Remover ${habit.name}`}
              >
                <Ionicons name="trash-outline" size={18} color={colors.onSurfaceMuted} />
              </Pressable>
            </View>

            <View style={styles.week}>
              {WEEKDAYS_SHORT.map((letra, i) => {
                const on = habit.days[i];
                const isHoje = i === hoje;
                return (
                  <Pressable
                    key={i}
                    onPress={() => toggleDay(habit, i)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`${habit.name} na ${WEEKDAYS_FULL[i]}`}
                    style={({ pressed }) => [
                      styles.day,
                      on && styles.dayOn,
                      isHoje && !on && styles.dayHoje,
                      pressed && { opacity: 0.6 },
                    ]}
                  >
                    <Txt
                      variant="caption"
                      color={on ? colors.onPrimary : isHoje ? colors.primary : colors.onSurfaceVariant}
                    >
                      {letra}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
          </Card>
        ))
      )}

      <SectionLabel>Novo hábito</SectionLabel>
      <Card>
        <View style={styles.addRow}>
          <Input
            flexible
            placeholder="Ex.: Academia"
            value={novo}
            onChangeText={setNovo}
            onSubmitEditing={add}
            returnKeyType="done"
          />
          <Button icon="add" onPress={add} a11yLabel="Adicionar hábito" disabled={!novo.trim()} />
        </View>
        <Txt variant="caption" color={colors.onSurfaceMuted} style={{ marginTop: spacing.sm }}>
          Depois de criar, toque nos dias da semana em que ele acontece.
        </Txt>
      </Card>
    </Screen>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  flex: { flex: 1 },
  habitHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.lg },
  day: {
    width: touch.dense - 6,
    height: touch.dense - 6,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOn: { backgroundColor: colors.primary },
  dayHoje: { borderWidth: 1.5, borderColor: colors.primary },
  addRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  divisor: { height: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant },
  treinoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    minHeight: touch.min + 12,
  },
});

import React, { useCallback, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Banner,
  Button,
  Card,
  Chip,
  EmptyState,
  ExerciseGif,
  Loading,
  Screen,
  SectionLabel,
  Txt,
} from '../components';
import { useResource } from '../data/useResource';
import {
  apiIsConfigured,
  deleteWorkoutExercise,
  getWorkout,
  updateWorkoutExercise,
} from '../data/api';
import {
  WORKOUT_DAYS,
  WORKOUT_DAY_LABEL,
  type WorkoutDay,
  type WorkoutExercise,
} from '../data/types';
import { MEDIA_ATTRIBUTION } from '../data/exercises';
import { colors, radius, spacing } from '../theme';
import type { RotinaStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RotinaStackParamList, 'Treino'>;

const DAY_COLOR: Record<WorkoutDay, string> = {
  push: colors.blue,
  pull: colors.violet,
  legs: colors.green,
};

export function TreinoScreen({ navigation }: Props) {
  const { data, loading, refreshing, error, clearError, reload, mutate } = useResource(
    getWorkout,
    [] as WorkoutExercise[],
  );
  const [day, setDay] = useState<WorkoutDay>('push');
  const [aberto, setAberto] = useState<WorkoutExercise | null>(null);

  const doDia = data
    .filter((e) => e.day === day)
    .sort((a, b) => a.position - b.position);

  const remover = useCallback(
    (ex: WorkoutExercise) => {
      Alert.alert('Remover do treino', `"${ex.name}" sai da divisão.`, [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover',
          style: 'destructive',
          onPress: () =>
            mutate(
              (prev) => prev.filter((e) => e.id !== ex.id),
              () => deleteWorkoutExercise(ex.id),
            ),
        },
      ]);
    },
    [mutate],
  );

  const mudarSeries = useCallback(
    (ex: WorkoutExercise, delta: number) => {
      const sets = Math.max(1, Math.min(10, ex.sets + delta));
      if (sets === ex.sets) return;
      mutate(
        (prev) => prev.map((e) => (e.id === ex.id ? { ...e, sets } : e)),
        () => updateWorkoutExercise(ex.id, { sets }),
      );
    },
    [mutate],
  );

  if (loading) return <Screen><Loading /></Screen>;

  return (
    <>
      <Screen onRefresh={reload} refreshing={refreshing}>
        {!apiIsConfigured && (
          <Banner tone="warning" message="Sem API configurada — o treino não persiste." />
        )}
        {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dias}
        >
          {WORKOUT_DAYS.map((d) => (
            <Chip
              key={d}
              label={WORKOUT_DAY_LABEL[d]}
              dotColor={DAY_COLOR[d]}
              selected={day === d}
              onPress={() => setDay(d)}
            />
          ))}
        </ScrollView>

        <Button
          label="Adicionar do banco"
          icon="add"
          full
          onPress={() => navigation.navigate('BancoExercicios', { day })}
        />

        {doDia.length === 0 ? (
          <Card>
            <EmptyState
              icon="barbell-outline"
              title="Divisão vazia"
              body="Busque no banco de exercícios e adicione os movimentos desse dia."
              actionLabel="Abrir banco"
              onAction={() => navigation.navigate('BancoExercicios', { day })}
            />
          </Card>
        ) : (
          <>
            <SectionLabel
              right={
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  {doDia.length} exercícios
                </Txt>
              }
            >
              {WORKOUT_DAY_LABEL[day]}
            </SectionLabel>

            {doDia.map((ex, i) => (
              <Card key={ex.id} padded={false}>
                <View style={styles.row}>
                  <Pressable
                    onPress={() => setAberto(ex)}
                    accessibilityRole="button"
                    accessibilityLabel={`Ver animação de ${ex.name}`}
                  >
                    <ExerciseGif gif={ex.gif} size={64} label={ex.name} />
                  </Pressable>

                  <View style={styles.info}>
                    <Txt variant="caption" color={colors.onSurfaceMuted}>
                      {i + 1}º
                    </Txt>
                    <Txt variant="subheading" numberOfLines={2}>
                      {ex.name}
                    </Txt>
                    <View style={styles.series}>
                      <Pressable
                        onPress={() => mudarSeries(ex, -1)}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={`Menos uma série em ${ex.name}`}
                      >
                        <Ionicons name="remove-circle-outline" size={20} color={colors.onSurfaceVariant} />
                      </Pressable>
                      <Txt variant="numeric" color={colors.onSurfaceVariant}>
                        {ex.sets} x {ex.reps}
                      </Txt>
                      <Pressable
                        onPress={() => mudarSeries(ex, 1)}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={`Mais uma série em ${ex.name}`}
                      >
                        <Ionicons name="add-circle-outline" size={20} color={colors.onSurfaceVariant} />
                      </Pressable>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => remover(ex)}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel={`Remover ${ex.name}`}
                  >
                    <Ionicons name="trash-outline" size={18} color={colors.onSurfaceMuted} />
                  </Pressable>
                </View>
              </Card>
            ))}

            <Txt variant="caption" color={colors.onSurfaceMuted} center>
              Animações {MEDIA_ATTRIBUTION}
            </Txt>
          </>
        )}
      </Screen>

      {/* GIF em tamanho grande */}
      <Modal visible={!!aberto} transparent animationType="fade" onRequestClose={() => setAberto(null)}>
        <Pressable style={styles.backdrop} onPress={() => setAberto(null)}>
          <View style={styles.zoom}>
            <ExerciseGif gif={aberto?.gif ?? null} size={280} label={aberto?.name} />
            <Txt variant="heading" center style={{ marginTop: spacing.lg }}>
              {aberto?.name}
            </Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted} center>
              {aberto?.sets} séries x {aberto?.reps} repetições
            </Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted} center style={{ marginTop: spacing.sm }}>
              {MEDIA_ATTRIBUTION}
            </Txt>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  dias: { gap: spacing.sm, paddingVertical: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  info: { flex: 1, gap: 2 },
  series: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  zoom: {
    backgroundColor: colors.surfaceHighest,
    borderRadius: radius.xxl,
    padding: spacing.xl,
    alignItems: 'center',
  },
});

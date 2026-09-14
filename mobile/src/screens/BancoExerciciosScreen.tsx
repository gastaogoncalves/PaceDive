import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  ExerciseGif,
  Input,
  Screen,
  Txt,
} from '../components';
import { addWorkoutExercise, getWorkout } from '../data/api';
import {
  BODY_PARTS,
  BODY_PART_PT,
  EQUIPMENT_PT,
  MEDIA_ATTRIBUTION,
  TARGET_PT,
  searchExercises,
  type Exercise,
} from '../data/exercises';
import { WORKOUT_DAY_LABEL } from '../data/types';
import { colors, spacing, touch } from '../theme';
import type { RotinaStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RotinaStackParamList, 'BancoExercicios'>;

// 1.324 exercícios com animação. A busca roda em cima do índice embutido
// (149 KB), então não depende de rede — só o GIF é que vem por URL.
export function BancoExerciciosScreen({ route, navigation }: Props) {
  const { day } = route.params;
  const [busca, setBusca] = useState('');
  const [parte, setParte] = useState<string | undefined>();
  const [adicionando, setAdicionando] = useState<string | null>(null);

  const resultados = useMemo(() => searchExercises(busca, parte).slice(0, 80), [busca, parte]);

  async function adicionar(ex: Exercise) {
    setAdicionando(ex.id);
    try {
      const atual = await getWorkout();
      const position = atual.filter((e) => e.day === day).length;
      await addWorkoutExercise({
        day,
        name: ex.name,
        exerciseId: ex.id,
        gif: ex.gifUrl.split('/').pop() ?? null,
        sets: 3,
        reps: '10-12',
        position,
        weight: null,
      });
      Alert.alert(
        'Adicionado',
        `"${ex.name}" entrou em ${WORKOUT_DAY_LABEL[day]}.\n\nRenomeie pelo nome que você usa na academia direto na tela do treino.`,
        [
          { text: 'Continuar buscando' },
          { text: 'Ver treino', onPress: () => navigation.goBack() },
        ],
      );
    } catch (e) {
      Alert.alert('Não consegui adicionar', e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setAdicionando(null);
    }
  }

  return (
    <Screen scroll={false}>
      <View style={styles.header}>
        <Input
          placeholder="Buscar: supino, bíceps, polia..."
          value={busca}
          onChangeText={setBusca}
          autoCorrect={false}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtros}>
          <Chip label="Todos" selected={!parte} onPress={() => setParte(undefined)} />
          {BODY_PARTS.map((b) => (
            <Chip
              key={b}
              label={BODY_PART_PT[b]}
              selected={parte === b}
              onPress={() => setParte(parte === b ? undefined : b)}
            />
          ))}
        </ScrollView>

        <Txt variant="caption" color={colors.onSurfaceMuted}>
          {resultados.length === 80 ? '80+ resultados' : `${resultados.length} resultados`} · adicionando em{' '}
          {WORKOUT_DAY_LABEL[day]}
        </Txt>
      </View>

      <FlatList
        data={resultados}
        keyExtractor={(e) => e.id}
        contentContainerStyle={styles.lista}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        windowSize={5}
        ListEmptyComponent={
          <Card>
            <EmptyState
              icon="search-outline"
              title="Nada encontrado"
              body="Tente outro termo — a busca também aceita inglês (bench press, curl, squat)."
            />
          </Card>
        }
        ListFooterComponent={
          resultados.length > 0 ? (
            <Txt variant="caption" color={colors.onSurfaceMuted} center style={{ paddingVertical: spacing.lg }}>
              Animações {MEDIA_ATTRIBUTION}
            </Txt>
          ) : null
        }
        renderItem={({ item }) => (
          <Card padded={false} style={{ marginBottom: spacing.md }}>
            <View style={styles.row}>
              <ExerciseGif gif={item.gifUrl.split('/').pop() ?? null} size={60} label={item.name} />
              <View style={styles.info}>
                <Txt variant="bodyMedium" numberOfLines={2}>
                  {item.name}
                </Txt>
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  {TARGET_PT[item.target] ?? item.target} · {EQUIPMENT_PT[item.equipment] ?? item.equipment}
                </Txt>
              </View>
              <Pressable
                onPress={() => adicionar(item)}
                disabled={adicionando === item.id}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Adicionar ${item.name} ao treino`}
                style={styles.add}
              >
                <Ionicons
                  name={adicionando === item.id ? 'hourglass-outline' : 'add-circle'}
                  size={28}
                  color={colors.primary}
                />
              </Pressable>
            </View>
          </Card>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.md },
  filtros: { gap: spacing.sm, paddingVertical: spacing.xs },
  lista: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  info: { flex: 1, gap: 2 },
  add: { minWidth: touch.dense - 12, alignItems: 'center' },
});

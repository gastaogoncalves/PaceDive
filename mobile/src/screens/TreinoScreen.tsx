import React, { useCallback, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import {
  Banner,
  Button,
  Card,
  Chip,
  EmptyState,
  ExerciseGif,
  Input,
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
  addWorkoutExercise,
} from '../data/api';
import {
  WORKOUT_SPLITS,
  WORKOUT_DAY_LABEL,
  type WorkoutDay,
  type WorkoutExercise,
} from '../data/types';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import type { RotinaStackParamList } from '../navigation/types';
import { useAlturaTeclado } from '../lib/useTeclado';
import { Alerta as Alert, ComandoDeTreino } from '../components';
import { interpretarExercicio } from '../lib/comandoTreino';


// As divisões NÃO têm cor própria.
//
// Tinham: azul, violeta, verde e rosa, uma por divisão. Nenhuma delas queria
// dizer nada — não existe "a cor do push" —, e num app em que cor é informação
// (categoria de gasto, tipo de compromisso) quatro cores decorativas gastam o
// vocabulário à toa. Qual divisão está aberta se lê pelo chip selecionado, que
// agora é laranja cheio.

export function TreinoScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RotinaStackParamList>>();
  const [novaDivisao, setNovaDivisao] = useState('');
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const teclado = useAlturaTeclado();
  const { data, loading, refreshing, error, clearError, reload, mutate } = useResource(
    getWorkout,
    [] as WorkoutExercise[],
  );
  const [day, setDay] = useState<WorkoutDay>('push');
  const [aberto, setAberto] = useState<WorkoutExercise | null>(null);
  const [editandoCarga, setEditandoCarga] = useState<WorkoutExercise | null>(null);
  const [carga, setCarga] = useState('');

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

  const salvarCarga = useCallback(() => {
    const ex = editandoCarga;
    if (!ex) return;
    const txt = carga.trim().replace(',', '.');
    // campo vazio limpa a carga; caso contrário precisa ser número >= 0
    const weight = txt === '' ? null : Number(txt);
    if (weight !== null && (!Number.isFinite(weight) || weight < 0)) {
      Alert.alert('Carga inválida', 'Informe um número em kg, ou deixe vazio pra limpar.');
      return;
    }
    setEditandoCarga(null);
    mutate(
      (prev) => prev.map((e) => (e.id === ex.id ? { ...e, weight } : e)),
      () => updateWorkoutExercise(ex.id, { weight }),
    );
  }, [editandoCarga, carga, mutate]);

  const abrirCarga = useCallback((ex: WorkoutExercise) => {
    setCarga(ex.weight === null ? '' : String(ex.weight).replace('.', ','));
    setEditandoCarga(ex);
  }, []);

  /**
   * O que fazer com a frase ditada.
   *
   * Remover procura pelo NOME dentro da lista do dia, sem exigir que bata
   * letra por letra: quem fala "tira a rosca" quer tirar a "Rosca direta", e
   * cobrar o nome completo transformaria o comando de voz num jogo de
   * adivinhação.
   */
  async function porVoz(frase: string) {
    const lido = interpretarExercicio(frase);
    if (!lido) return;

    const doDiaAtual = (data ?? []).filter((e) => e.day === day);

    if (lido.remover) {
      const alvo = doDiaAtual.find((e) =>
        e.name.toLowerCase().includes(lido.nome.toLowerCase()),
      );
      if (!alvo) {
        Alert.alert('Não achei', `Não há "${lido.nome}" no treino de hoje.`);
        return;
      }
      await mutate(
        (prev) => prev.filter((e) => e.id !== alvo.id),
        () => deleteWorkoutExercise(alvo.id),
      );
      return;
    }

    const novo = await addWorkoutExercise({
      day,
      name: lido.nome,
      exerciseId: lido.exerciseId,
      gif: lido.gif,
      sets: lido.series,
      reps: lido.reps,
      position: doDiaAtual.length,
      weight: lido.peso,
    });
    mutate((prev) => [...prev, novo], async () => {});
  }

  // As divisões oferecidas: as clássicas mais as que já têm exercício.
  //
  // Sai do DADO, e não de uma lista escrita no código — assim uma divisão
  // criada aqui aparece sozinha da próxima vez, sem precisar de outro lugar
  // pra guardar "quais divisões existem".
  const divisoes = useMemo(() => {
    const doUsuario = (data ?? []).map((e) => e.day);
    return [...new Set([...WORKOUT_SPLITS, ...doUsuario])];
  }, [data]);

  async function criarDivisao() {
    const nome = novaDivisao.trim();
    if (!nome) return;
    setNovaDivisao('');
    setDay(nome);
  }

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
          {/* Só as divisões: 'livre' é justamente o treino SEM lista, então
              não teria o que planejar aqui. Ele se registra na tela Hoje. */}
          {divisoes.map((d) => (
            <Chip
              key={d}
              label={WORKOUT_DAY_LABEL[d] ?? d}
              selected={day === d}
              onPress={() => setDay(d)}
            />
          ))}
        </ScrollView>

        {/* Criar uma divisão nova.
            
            Ela passa a existir no momento em que ganha o primeiro exercício —
            não há cadastro de divisões em lugar nenhum, e não precisa haver:
            "quais divisões existem" é uma pergunta que os próprios exercícios
            respondem. */}
        <View style={styles.novaDivisao}>
          <Input
            flexible
            value={novaDivisao}
            onChangeText={setNovaDivisao}
            placeholder="Nova divisão: peito e tríceps, funcional…"
            onSubmitEditing={criarDivisao}
            returnKeyType="done"
          />
          <Button
            label="Criar"
            variant="secondary"
            disabled={!novaDivisao.trim()}
            onPress={criarDivisao}
          />
        </View>

        <Button
          label="Adicionar do banco"
          icon="add"
          variant="secondary"
          full
          onPress={() => navigation.navigate('BancoExercicios', { day })}
        />

        {/* O caminho falado fica ANTES da lista, e o banco virou secundário:
            ditar é mais rápido que procurar num catálogo de centenas, e quem
            está montando o treino pela primeira vez não sabe o nome que o
            catálogo usa — sabe o nome que a academia usa. */}
        <ComandoDeTreino day={day} onExercicio={porVoz} />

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

                      <Pressable
                        onPress={() => abrirCarga(ex)}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={
                          ex.weight === null
                            ? `Definir carga de ${ex.name}`
                            : `Carga de ${ex.name}: ${ex.weight} quilos. Tocar pra alterar.`
                        }
                        style={[styles.carga, ex.weight !== null && styles.cargaOn]}
                      >
                        <Ionicons
                          name="barbell"
                          size={13}
                          color={ex.weight === null ? colors.onSurfaceMuted : colors.onPrimary}
                        />
                        <Txt
                          variant="caption"
                          color={ex.weight === null ? colors.onSurfaceMuted : colors.onPrimary}
                        >
                          {ex.weight === null ? 'carga' : `${ex.weight} kg`}
                        </Txt>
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

          </>
        )}
      </Screen>

      {/* Editor de carga */}
      <Modal
        visible={!!editandoCarga}
        transparent
        animationType="fade"
        onRequestClose={() => setEditandoCarga(null)}
      >
        <Pressable style={styles.backdrop} onPress={() => setEditandoCarga(null)}>
          <Pressable style={[styles.cargaBox, { paddingBottom: teclado + spacing.xxl }]} onPress={(e) => e.stopPropagation()}>
            <Txt variant="heading" center>
              {editandoCarga?.name}
            </Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted} center style={{ marginBottom: spacing.md }}>
              Carga em kg — deixe vazio pra limpar
            </Txt>
            <Input
              value={carga}
              onChangeText={setCarga}
              placeholder="Ex.: 40"
              keyboardType="decimal-pad"
              autoFocus
              onSubmitEditing={salvarCarga}
              returnKeyType="done"
            />
            <View style={styles.cargaAtalhos}>
              {[-5, -2.5, 2.5, 5].map((d) => (
                <Pressable
                  key={d}
                  onPress={() => {
                    const atual = Number((carga || '0').replace(',', '.')) || 0;
                    const novo = Math.max(0, atual + d);
                    setCarga(String(novo).replace('.', ','));
                  }}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={`${d > 0 ? 'Somar' : 'Subtrair'} ${Math.abs(d)} quilos`}
                  style={styles.atalho}
                >
                  <Txt variant="caption" color={colors.onSurfaceVariant}>
                    {d > 0 ? `+${d}` : d}
                  </Txt>
                </Pressable>
              ))}
            </View>
            <View style={styles.cargaAcoes}>
              <Button
                label="Cancelar"
                variant="secondary"
                onPress={() => setEditandoCarga(null)}
                style={{ flex: 1 }}
              />
              <Button label="Salvar" onPress={salvarCarga} style={{ flex: 1 }} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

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
              {aberto?.weight != null ? ` · ${aberto.weight} kg` : ''}
            </Txt>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  novaDivisao: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  dias: { gap: spacing.sm, paddingVertical: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  info: { flex: 1, gap: 2 },
  series: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs },
  carga: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceHigh,
  },
  // Cheio, como o chip selecionado: o pêssego com texto laranja escuro lia
  // como marrom, e era o mesmo par que incomodava no seletor de tema.
  cargaOn: { backgroundColor: colors.primary },
  cargaBox: {
    backgroundColor: colors.surfaceHighest,
    borderRadius: radius.xxl,
    padding: spacing.xl,
    width: '100%',
    maxWidth: 340,
    gap: spacing.md,
  },
  cargaAtalhos: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  atalho: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceHigh,
  },
  cargaAcoes: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xs },
  backdrop: {
    flex: 1,
    backgroundColor: colors.scrimForte,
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

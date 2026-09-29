import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { TarefasStackParamList } from '../navigation/types';
import { Animated, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Banner,
  Button,
  Card,
  Checkbox,
  Chip,
  EmptyState,
  Input,
  LinhaDeslizavel,
  Loading,
  Screen,
  SectionLabel,
  Segmentado,
  Txt,
} from '../components';
import { useResource } from '../data/useResource';
import { apiIsConfigured, createTask, deleteTask, getTasks, updateTask } from '../data/api';
import {
  CATEGORY_LABEL,
  TASK_CATEGORIES,
  type Task,
  type TaskCategory,
} from '../data/types';
import { catColor, radius, spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { addDays, humanDate, isOverdue, todayISO } from '../lib/date';
import { SAIDA } from '../lib/movimento';
import { useAlturaTeclado } from '../lib/useTeclado';
import { Alerta as Alert, Calendario } from '../components';

type Filter = 'abertas' | 'hoje' | 'atrasadas' | 'todas';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'abertas', label: 'Abertas' },
  { key: 'hoje', label: 'Hoje' },
  { key: 'atrasadas', label: 'Atrasadas' },
  { key: 'todas', label: 'Todas' },
];

const PRAZOS = [
  { label: 'Hoje', value: () => todayISO() },
  { label: 'Amanhã', value: () => addDays(todayISO(), 1) },
  { label: 'Em uma semana', value: () => addDays(todayISO(), 7) },
  { label: 'Sem prazo', value: () => null },
];

export function TarefasScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TarefasStackParamList>>();
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { data: tasks, loading, refreshing, error, clearError, reload, mutate } = useResource(getTasks, [] as Task[]);
  const [filter, setFilter] = useState<Filter>('abertas');

  // Trocar de filtro: a lista entra pelo lado pra onde você foi (28 px +
  // fade, 440 ms) — aprovado na prévia.
  const entradaDaLista = useRef(new Animated.Value(1)).current;
  const ladoDaLista = useRef(new Animated.Value(0)).current;
  const trocarFiltro = useCallback(
    (novo: Filter) => {
      if (novo === filter) return;
      const ordem = FILTERS.map((f) => f.key);
      const lado = ordem.indexOf(novo) > ordem.indexOf(filter) ? 28 : -28;
      entradaDaLista.setValue(0);
      ladoDaLista.setValue(lado);
      setFilter(novo);
      Animated.parallel([
        Animated.timing(entradaDaLista, { toValue: 1, duration: 440, easing: SAIDA, useNativeDriver: true }),
        Animated.timing(ladoDaLista, { toValue: 0, duration: 440, easing: SAIDA, useNativeDriver: true }),
      ]).start();
    },
    [filter, entradaDaLista, ladoDaLista],
  );
  const [editing, setEditing] = useState<Task | 'novo' | null>(null);

  const visible = useMemo(() => {
    const today = todayISO();
    return tasks.filter((t) => {
      if (filter === 'abertas') return !t.done;
      if (filter === 'hoje') return !t.done && t.dueDate === today;
      if (filter === 'atrasadas') return isOverdue(t.dueDate, t.done);
      return true;
    });
  }, [tasks, filter]);

  const byCategory = useMemo(() => {
    return TASK_CATEGORIES.map((cat) => ({
      cat,
      items: visible.filter((t) => t.category === cat),
    })).filter((g) => g.items.length > 0);
  }, [visible]);

  const toggle = useCallback(
    (task: Task) =>
      mutate(
        (prev) => prev.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)),
        () => updateTask(task.id, { done: !task.done }),
      ),
    [mutate],
  );

  /**
   * Apaga na hora, e oferece desfazer.
   *
   * O diálogo de confirmação saiu. Ele custa dois toques em toda exclusão pra
   * proteger do engano raro, e ainda protege mal: quem erra o alvo confirma no
   * automático. Desfazer é a troca certa — um toque pra fazer, um pra voltar
   * atrás, e a decisão fica com quem viu o resultado em vez de com quem leu um
   * aviso antes dele.
   *
   * A exclusão no servidor só acontece quando a faixa some. Até lá, desfazer é
   * de graça: não houve o que reverter.
   */
  const [desfazer, setDesfazer] = useState<Task | null>(null);
  const relogioDoDesfazer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const remove = useCallback(
    (task: Task) => {
      mutate((prev) => prev.filter((t) => t.id !== task.id), async () => {});
      setDesfazer(task);

      if (relogioDoDesfazer.current) clearTimeout(relogioDoDesfazer.current);
      relogioDoDesfazer.current = setTimeout(() => {
        setDesfazer(null);
        deleteTask(task.id).catch(() => reload());
      }, 6000);
    },
    [mutate, reload],
  );

  const voltarAtras = useCallback(() => {
    if (relogioDoDesfazer.current) clearTimeout(relogioDoDesfazer.current);
    setDesfazer((tarefa) => {
      if (tarefa) mutate((prev) => [tarefa, ...prev], async () => {});
      return null;
    });
  }, [mutate]);

  // O relógio não pode sobreviver à tela: sair com uma exclusão pendente
  // dispararia o apagamento com a tela já desmontada.
  useEffect(() => {
    return () => {
      if (relogioDoDesfazer.current) clearTimeout(relogioDoDesfazer.current);
    };
  }, []);

  const save = useCallback(
    async (draft: { title: string; category: TaskCategory; dueDate: string | null }, existing: Task | null) => {
      setEditing(null);
      if (existing) {
        await mutate(
          (prev) => prev.map((t) => (t.id === existing.id ? { ...t, ...draft } : t)),
          () => updateTask(existing.id, draft),
        );
      } else {
        // sem id real ainda: cria, e só então entra na lista (ou mostra o erro)
        try {
          const created = await createTask(draft);
          mutate((prev) => [created, ...prev], async () => {});
        } catch (e) {
          // o useResource só reverte o que ele mesmo aplicou; aqui avisamos direto
          Alert.alert('Não consegui criar', e instanceof Error ? e.message : 'Tente de novo.');
        }
      }
    },
    [mutate],
  );

  if (loading) return <Screen><Loading /></Screen>;

  const doneCount = tasks.filter((t) => t.done).length;

  return (
    <>
      <Screen onRefresh={reload} refreshing={refreshing}>
        {!apiIsConfigured && (
          <Banner tone="warning" message="Dados de exemplo — configure EXPO_PUBLIC_API_URL no .env." />
        )}
        {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

        <Segmentado
          opcoes={FILTERS.map((f) => ({ valor: f.key, rotulo: f.label }))}
          valor={filter}
          aoMudar={trocarFiltro}
        />

        {desfazer && (
          <Pressable onPress={voltarAtras} accessibilityRole="button" style={styles.desfazer}>
            <Ionicons name="arrow-undo-outline" size={18} color={colors.onPrimary} />
            <Txt variant="bodyMedium" color={colors.onPrimary} style={styles.flex} numberOfLines={1}>
              "{desfazer.title}" excluída
            </Txt>
            <Txt variant="bodyMedium" color={colors.onPrimary}>
              Desfazer
            </Txt>
          </Pressable>
        )}

        <View style={styles.acoes}>
          <Button
            label="Nova tarefa"
            icon="add"
            style={styles.flex}
            onPress={() => setEditing('novo')}
          />
          {/* O calendário deixou de ser uma aba: é a mesma informação desta
              tela em outra forma — prazo é tarefa com data. Em abas separadas,
              você precisava lembrar em qual das duas tinha anotado. */}
          <Button
            label="Calendário"
            icon="calendar-outline"
            variant="secondary"
            style={styles.flex}
            onPress={() => navigation.navigate('Calendario')}
          />
        </View>

        <Animated.View style={{ opacity: entradaDaLista, transform: [{ translateX: ladoDaLista }] }}>
        {byCategory.length === 0 ? (
          <Card>
            <EmptyState
              icon="checkmark-done-outline"
              title={filter === 'abertas' ? 'Tudo em dia' : 'Nada nesse filtro'}
              body={
                filter === 'abertas'
                  ? `Você concluiu ${doneCount} ${doneCount === 1 ? 'tarefa' : 'tarefas'}.`
                  : 'Experimente outro filtro.'
              }
              actionLabel="Criar tarefa"
              onAction={() => setEditing('novo')}
            />
          </Card>
        ) : (
          byCategory.map(({ cat, items }) => (
            <View key={cat} style={styles.group}>
              <SectionLabel
                right={
                  <Txt variant="caption" color={colors.onSurfaceMuted}>
                    {items.length}
                  </Txt>
                }
              >
                {CATEGORY_LABEL[cat]}
              </SectionLabel>
              <Card padded={false} style={styles.cardDaLista}>
                {items.map((task, i) => (
                  <View key={task.id}>
                    {i > 0 && <View style={styles.divider} />}
                    <LinhaDeslizavel rotulo={task.title} aoExcluir={() => remove(task)}>
                    <View style={styles.row}>
                      <Checkbox checked={task.done} onToggle={() => toggle(task)} label={task.title} />
                      <Pressable
                        style={styles.rowText}
                        onPress={() => setEditing(task)}
                        accessibilityRole="button"
                        accessibilityLabel={`Editar ${task.title}`}
                      >
                        <Txt
                          variant="bodyMedium"
                          color={task.done ? colors.onSurfaceMuted : colors.onSurface}
                          style={task.done && styles.struck}
                        >
                          {task.title}
                        </Txt>
                        <View style={styles.meta}>
                          <View style={[styles.dot, { backgroundColor: catColor(colors)[cat] }]} />
                          <Txt
                            variant="caption"
                            color={isOverdue(task.dueDate, task.done) ? colors.danger : colors.onSurfaceMuted}
                          >
                            {task.dueDate ? humanDate(task.dueDate) : 'Sem prazo'}
                          </Txt>
                        </View>
                      </Pressable>
                      <Pressable
                        onPress={() => remove(task)}
                        hitSlop={12}
                        accessibilityRole="button"
                        accessibilityLabel={`Excluir ${task.title}`}
                        style={styles.trash}
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.onSurfaceMuted} />
                      </Pressable>
                    </View>
                    </LinhaDeslizavel>
                  </View>
                ))}
              </Card>
            </View>
          ))
        )}
        </Animated.View>
      </Screen>

      <TaskSheet
        key={editing === 'novo' ? 'novo' : (editing?.id ?? 'fechado')}
        task={editing === 'novo' ? null : editing}
        visible={editing !== null}
        onClose={() => setEditing(null)}
        onSave={save}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Criar/editar numa folha própria: antes só dava pra criar, sempre na categoria
// "trabalho" e sempre sem prazo — os campos existiam no modelo e na API, mas
// não havia interface pra eles.
interface SheetProps {
  task: Task | null;
  visible: boolean;
  onClose: () => void;
  onSave: (
    draft: { title: string; category: TaskCategory; dueDate: string | null },
    existing: Task | null,
  ) => void;
}

function TaskSheet({ task, visible, onClose, onSave }: SheetProps) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const teclado = useAlturaTeclado();
  const [title, setTitle] = useState(task?.title ?? '');
  const [category, setCategory] = useState<TaskCategory>(task?.category ?? 'trabalho');
  const [dueDate, setDueDate] = useState<string | null>(task?.dueDate ?? null);

  const canSave = title.trim().length > 0;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fechar" />
      <View style={[styles.sheet, { paddingBottom: teclado + spacing.xxl }]}>
        <View style={styles.grabber} />
        {/* Rola: a folha cresceu com a grade do calendário dentro, e o que não
            cabe numa folha que não rola simplesmente some. */}
        <ScrollView
          contentContainerStyle={styles.conteudo}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
        <Txt variant="title">{task ? 'Editar tarefa' : 'Nova tarefa'}</Txt>

        <Input
          label="O que precisa ser feito?"
          placeholder="Ex.: Revisar base do Farol"
          value={title}
          onChangeText={setTitle}
          autoFocus
          returnKeyType="done"
        />

        <View style={styles.field}>
          <Txt variant="caption" color={colors.onSurfaceVariant}>
            Área
          </Txt>
          <View style={styles.chips}>
            {TASK_CATEGORIES.map((c) => (
              <Chip
                key={c}
                label={CATEGORY_LABEL[c]}
                dotColor={catColor(colors)[c]}
                selected={category === c}
                onPress={() => setCategory(c)}
              />
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <Txt variant="caption" color={colors.onSurfaceVariant}>
            Prazo
          </Txt>
          <View style={styles.chips}>
            {PRAZOS.map((p) => {
              const v = p.value();
              return (
                <Chip key={p.label} label={p.label} selected={dueDate === v} onPress={() => setDueDate(v)} />
              );
            })}
          </View>
          {/* Mesma grade do calendário: os atalhos cobrem o comum, e ela cobre
              a data específica, que antes não tinha como escolher. */}
          <Calendario selecionado={dueDate} onSelecionar={setDueDate} />

          {dueDate && (
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              Vence {humanDate(dueDate).toLowerCase()}
            </Txt>
          )}
        </View>

        </ScrollView>

        <View style={styles.actions}>
          <Button label="Cancelar" variant="secondary" onPress={onClose} style={styles.flex} />
          <Button
            label={task ? 'Salvar' : 'Criar'}
            disabled={!canSave}
            onPress={() => onSave({ title: title.trim(), category, dueDate }, task)}
            style={styles.flex}
          />
        </View>
      </View>
    </Modal>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  acoes: { flexDirection: 'row', gap: spacing.md },
  desfazer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    minHeight: touch.min,
  },
  // Recorta as linhas nos cantos do cartão (a linha arrastada tem fundo próprio).
  cardDaLista: { overflow: 'hidden' },
  group: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: touch.min,
  },
  rowText: { flex: 1, gap: 2, justifyContent: 'center' },
  struck: { textDecorationLine: 'line-through' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  trash: { padding: spacing.xs },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant, marginLeft: 54 },
  backdrop: { flex: 1, backgroundColor: colors.scrim },
  sheet: {
    maxHeight: '88%',
    backgroundColor: colors.surfaceHighest,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    padding: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.outline,
    alignSelf: 'center',
    marginBottom: spacing.xs,
  },
  conteudo: { gap: spacing.lg, paddingBottom: spacing.md },
  field: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
});

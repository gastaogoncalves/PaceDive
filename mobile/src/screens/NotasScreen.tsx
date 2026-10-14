import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  Txt,
} from '../components';
import { useResource } from '../data/useResource';
import { apiIsConfigured, createNote, deleteNote, getNotes, updateNote } from '../data/api';
import {
  CATEGORY_LABEL,
  TASK_CATEGORIES,
  type Note,
  type TaskCategory,
} from '../data/types';
import { catColor, radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { shortStamp } from '../lib/date';
import { useAlturaTeclado } from '../lib/useTeclado';
import { Alerta as Alert } from '../components';

/** `pedidoNovo`: o "Novo" único da Agenda abre a nota nova (2.66.1). */
export function NotasScreen({ pedidoNovo }: { pedidoNovo?: number } = {}) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { data: notes, loading, refreshing, error, clearError, reload, mutate } = useResource(
    getNotes,
    [] as Note[],
  );
  const [editando, setEditando] = useState<Note | 'nova' | null>(null);
  useEffect(() => {
    if (pedidoNovo) setEditando('nova');
  }, [pedidoNovo]);

  const remove = useCallback(
    (note: Note) => {
      Alert.alert('Excluir nota', `"${note.title}" será removida.`, [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () =>
            mutate(
              (prev) => prev.filter((n) => n.id !== note.id),
              () => deleteNote(note.id),
            ),
        },
      ]);
    },
    [mutate],
  );

  const save = useCallback(
    async (draft: { title: string; category: TaskCategory; content: string }, existing: Note | null) => {
      setEditando(null);
      if (existing) {
        await mutate(
          (prev) =>
            prev.map((n) =>
              n.id === existing.id ? { ...n, ...draft, updatedAt: new Date().toISOString() } : n,
            ),
          () => updateNote(existing.id, draft),
        );
      } else {
        try {
          const created = await createNote(draft);
          mutate((prev) => [created, ...prev], async () => {});
        } catch (e) {
          Alert.alert('Não consegui criar', e instanceof Error ? e.message : 'Tente de novo.');
        }
      }
    },
    [mutate],
  );

  if (loading) return <Screen><Loading /></Screen>;

  return (
    <>
      <Screen onRefresh={reload} refreshing={refreshing}>
        {!apiIsConfigured && (
          <Banner tone="warning" message="Dados de exemplo — configure EXPO_PUBLIC_API_URL no .env." />
        )}
        {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

        {pedidoNovo === undefined && <Button label="Nova nota" icon="add" full onPress={() => setEditando('nova')} />}

        {notes.length === 0 ? (
          <Card>
            <EmptyState
              icon="document-text-outline"
              title="Nenhuma nota"
              body="Anote ideias, resumos de aula, o que for."
              actionLabel="Escrever a primeira"
              onAction={() => setEditando('nova')}
            />
          </Card>
        ) : (
          notes.map((note) => (
            <Card key={note.id} padded={false}>
              <Pressable
                style={styles.note}
                onPress={() => setEditando(note)}
                accessibilityRole="button"
                accessibilityLabel={`Abrir nota ${note.title}`}
              >
                <View style={styles.noteHead}>
                  <View style={[styles.dot, { backgroundColor: catColor(colors)[note.category] }]} />
                  <Txt variant="subheading" style={styles.flex} numberOfLines={1}>
                    {note.title}
                  </Txt>
                  <Txt variant="caption" color={colors.onSurfaceMuted}>
                    {shortStamp(note.updatedAt)}
                  </Txt>
                  <Pressable
                    onPress={() => remove(note)}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel={`Excluir ${note.title}`}
                  >
                    <Ionicons name="trash-outline" size={18} color={colors.onSurfaceMuted} />
                  </Pressable>
                </View>
                {!!note.content && (
                  <Txt variant="callout" color={colors.onSurfaceVariant} numberOfLines={3}>
                    {note.content}
                  </Txt>
                )}
              </Pressable>
            </Card>
          ))
        )}
      </Screen>

      <NoteSheet
        key={editando === 'nova' ? 'nova' : (editando?.id ?? 'fechado')}
        note={editando === 'nova' ? null : editando}
        visible={editando !== null}
        onClose={() => setEditando(null)}
        onSave={save}
      />
    </>
  );
}

function NoteSheet({
  note,
  visible,
  onClose,
  onSave,
}: {
  note: Note | null;
  visible: boolean;
  onClose: () => void;
  onSave: (
    draft: { title: string; category: TaskCategory; content: string },
    existing: Note | null,
  ) => void;
}) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const teclado = useAlturaTeclado();
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState(note?.title ?? '');
  const [category, setCategory] = useState<TaskCategory>(note?.category ?? 'pessoal');
  const [content, setContent] = useState(note?.content ?? '');

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.full}>
        <View style={[styles.fullHead, { paddingTop: insets.top + spacing.md }]}>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Fechar">
            <Ionicons name="close" size={24} color={colors.onSurfaceVariant} />
          </Pressable>
          <Txt variant="heading" style={styles.flex} numberOfLines={1}>
            {note ? 'Editar nota' : 'Nova nota'}
          </Txt>
          <Button
            label="Salvar"
            disabled={!title.trim()}
            onPress={() => onSave({ title: title.trim(), category, content }, note)}
          />
        </View>

        <View style={[styles.fullBody, { paddingBottom: teclado + spacing.xxl }]}>
          <Input placeholder="Título" value={title} onChangeText={setTitle} autoFocus />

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

          <Input
            placeholder="Escreva aqui..."
            value={content}
            onChangeText={setContent}
            multiline
            textAlignVertical="top"
            style={styles.editor}
          />
        </View>
      </View>
    </Modal>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  flex: { flex: 1 },
  note: { padding: spacing.lg, gap: spacing.sm },
  noteHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  full: { flex: 1, backgroundColor: colors.surface },
  fullHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.outlineVariant,
  },
  fullBody: { flex: 1, padding: spacing.lg, gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  editor: { flex: 1, minHeight: 200, borderRadius: radius.md, paddingTop: spacing.md },
});

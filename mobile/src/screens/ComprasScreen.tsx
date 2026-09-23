import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  Banner,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Input,
  Loading,
  Screen,
  SectionLabel,
  Txt,
} from '../components';
import { useResource } from '../data/useResource';
import {
  createShoppingItem,
  deleteShoppingItem,
  getShoppingList,
  updateShoppingItem,
} from '../data/api';
import type { ShoppingItem } from '../data/types';
import { iconeDoItem, sugerirItens } from '../lib/alimentos';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { money } from '../lib/date';
import { Alerta as Alert } from '../components';

export function ComprasScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { data, loading, refreshing, error, clearError, reload, mutate } = useResource(
    getShoppingList,
    [] as ShoppingItem[],
  );
  const [novo, setNovo] = useState('');

  const pendentes = data.filter((i) => !i.checked);
  const comprados = data.filter((i) => i.checked);
  // só soma o que já tem preço — o resto vem da nota fiscal depois
  const gastoPrevisto = comprados.reduce((s, i) => s + (i.price ?? 0) * i.qty, 0);
  const semPreco = comprados.filter((i) => i.price === null).length;

  const alternar = useCallback(
    (item: ShoppingItem) => {
      Haptics.selectionAsync().catch(() => {});
      mutate(
        (prev) => prev.map((i) => (i.id === item.id ? { ...i, checked: !i.checked } : i)),
        () => updateShoppingItem(item.id, { checked: !item.checked }),
      );
    },
    [mutate],
  );

  const mudarQtd = useCallback(
    (item: ShoppingItem, delta: number) => {
      const qty = Math.max(1, item.qty + delta);
      if (qty === item.qty) return;
      mutate(
        (prev) => prev.map((i) => (i.id === item.id ? { ...i, qty } : i)),
        () => updateShoppingItem(item.id, { qty }),
      );
    },
    [mutate],
  );

  const remover = useCallback(
    (item: ShoppingItem) =>
      mutate(
        (prev) => prev.filter((i) => i.id !== item.id),
        () => deleteShoppingItem(item.id),
      ),
    [mutate],
  );

  const adicionar = useCallback(
    async (nome?: string) => {
      const name = (nome ?? novo).trim();
      if (!name) return;
      setNovo('');
      try {
        const criado = await createShoppingItem({ name, qty: 1, unit: 'un' });
        mutate((prev) => [...prev, criado], async () => {});
      } catch (e) {
        Alert.alert('Não consegui adicionar', e instanceof Error ? e.message : 'Tente de novo.');
      }
    },
    [novo, mutate],
  );

  const limparComprados = useCallback(() => {
    if (comprados.length === 0) return;
    Alert.alert('Limpar comprados', `${comprados.length} itens saem da lista.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Limpar',
        style: 'destructive',
        onPress: () =>
          mutate(
            (prev) => prev.filter((i) => !i.checked),
            () => Promise.all(comprados.map((i) => deleteShoppingItem(i.id))),
          ),
      },
    ]);
  }, [comprados, mutate]);

  if (loading) return <Screen><Loading /></Screen>;

  const sugestoes = sugerirItens(novo);

  const linha = (item: ShoppingItem) => (
    <View key={item.id} style={styles.linha}>
      <Checkbox checked={item.checked} onToggle={() => alternar(item)} label={item.name} />
      <Ionicons name={iconeDoItem(item.name)} size={20} color={colors.onSurfaceVariant} />

      <View style={styles.info}>
        <Txt
          variant="bodyMedium"
          numberOfLines={1}
          color={item.checked ? colors.onSurfaceMuted : colors.onSurface}
          style={item.checked ? styles.riscado : undefined}
        >
          {item.name}
        </Txt>
        {(item.price !== null || item.brand) && (
          <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
            {item.brand ?? ''}
            {item.brand && item.price !== null ? ' · ' : ''}
            {item.price !== null ? money(item.price) : ''}
          </Txt>
        )}
      </View>

      {!item.checked && (
        <View style={styles.qtd}>
          <Pressable
            onPress={() => mudarQtd(item, -1)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Menos um de ${item.name}`}
          >
            <Ionicons name="remove-circle-outline" size={20} color={colors.onSurfaceVariant} />
          </Pressable>
          <Txt variant="numeric" color={colors.onSurfaceVariant}>
            {item.qty}
          </Txt>
          <Pressable
            onPress={() => mudarQtd(item, 1)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Mais um de ${item.name}`}
          >
            <Ionicons name="add-circle-outline" size={20} color={colors.onSurfaceVariant} />
          </Pressable>
        </View>
      )}

      <Pressable
        onPress={() => remover(item)}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={`Remover ${item.name}`}
      >
        <Ionicons name="close" size={18} color={colors.onSurfaceMuted} />
      </Pressable>
    </View>
  );

  return (
    <Screen onRefresh={reload} refreshing={refreshing}>
      {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

      <Card>
        <View style={styles.addRow}>
          <Input
            flexible
            placeholder="Adicionar item..."
            value={novo}
            onChangeText={setNovo}
            onSubmitEditing={() => adicionar()}
            returnKeyType="done"
            autoCorrect={false}
          />
          <Button icon="add" onPress={() => adicionar()} a11yLabel="Adicionar" disabled={!novo.trim()} />
        </View>

        {sugestoes.length > 0 && (
          <View style={styles.sugestoes}>
            {sugestoes.map((s) => (
              <Pressable
                key={s}
                onPress={() => adicionar(s)}
                accessibilityRole="button"
                accessibilityLabel={`Adicionar ${s}`}
                style={styles.sugestao}
              >
                <Ionicons name={iconeDoItem(s)} size={13} color={colors.onSurfaceMuted} />
                <Txt variant="caption" color={colors.onSurfaceVariant}>
                  {s}
                </Txt>
              </Pressable>
            ))}
          </View>
        )}
      </Card>

      <SectionLabel
        right={
          <Txt variant="caption" color={colors.onSurfaceMuted}>
            {pendentes.length} itens
          </Txt>
        }
      >
        Comprar
      </SectionLabel>

      <Card padded={false}>
        {pendentes.length === 0 ? (
          <View style={{ padding: spacing.lg }}>
            <EmptyState
              icon="cart-outline"
              title="Lista vazia"
              body="Digite acima pra adicionar. O ícone aparece sozinho."
            />
          </View>
        ) : (
          <View style={styles.lista}>{pendentes.map(linha)}</View>
        )}
      </Card>

      {comprados.length > 0 && (
        <>
          <SectionLabel
            right={
              <Pressable onPress={limparComprados} hitSlop={10} accessibilityRole="button">
                <Txt variant="caption" color={colors.primaryText}>
                  Limpar
                </Txt>
              </Pressable>
            }
          >
            No carrinho
          </SectionLabel>

          <Card padded={false}>
            <View style={styles.lista}>{comprados.map(linha)}</View>
          </Card>

          <Card>
            <View style={styles.total}>
              <Txt variant="bodyMedium">Total com preço</Txt>
              <Txt variant="numeric">{money(gastoPrevisto)}</Txt>
            </View>
            {semPreco > 0 && (
              <Txt variant="caption" color={colors.onSurfaceMuted} style={{ marginTop: spacing.xs }}>
                {semPreco} {semPreco === 1 ? 'item ainda sem preço' : 'itens ainda sem preço'} — o preço
                e a marca entram quando você registrar a nota fiscal.
              </Txt>
            )}
          </Card>
        </>
      )}
    </Screen>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  addRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  sugestoes: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  sugestao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceHigh,
  },
  lista: { paddingVertical: spacing.sm },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  info: { flex: 1, gap: 2 },
  riscado: { textDecorationLine: 'line-through' },
  qtd: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  total: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});

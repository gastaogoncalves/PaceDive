import React, { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Banner,
  Button,
  Card,
  Chip,
  EmptyState,
  IconBadge,
  Input,
  Loading,
  ProgressBar,
  Screen,
  SectionLabel,
  Txt,
} from '../components';
import { useResource } from '../data/useResource';
import {
  apiIsConfigured,
  createExpense,
  deleteExpense,
  getExpenses,
  getSettings,
} from '../data/api';
import type { Expense, ExpenseType, Settings } from '../data/types';
import { colors, radius, spacing } from '../theme';
import { money } from '../lib/date';

interface Financeiro {
  expenses: Expense[];
  settings: Settings;
}

const EMPTY: Financeiro = { expenses: [], settings: { monthlyBudget: 0, displayName: '' } };

const fetchAll = async (): Promise<Financeiro> => {
  const [expenses, settings] = await Promise.all([getExpenses(), getSettings()]);
  return { expenses, settings };
};

const TIPO_LABEL: Record<ExpenseType, string> = { fixo: 'Fixo', variavel: 'Variável' };

export function FinanceiroScreen() {
  const { data, loading, refreshing, error, clearError, reload, mutate } = useResource(fetchAll, EMPTY);
  const [desc, setDesc] = useState('');
  const [valor, setValor] = useState('');
  const [tipo, setTipo] = useState<ExpenseType>('variavel');

  const { fixos, variaveis, total } = useMemo(() => {
    const fixos = data.expenses.filter((e) => e.type === 'fixo');
    const variaveis = data.expenses.filter((e) => e.type === 'variavel');
    return {
      fixos,
      variaveis,
      total: data.expenses.reduce((s, e) => s + e.amount, 0),
    };
  }, [data.expenses]);

  const budget = data.settings.monthlyBudget || 0;
  const restante = budget - total;
  const estourou = budget > 0 && total > budget;

  const remove = useCallback(
    (exp: Expense) => {
      Alert.alert('Excluir gasto', `"${exp.desc}" será removido.`, [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () =>
            mutate(
              (prev) => ({ ...prev, expenses: prev.expenses.filter((e) => e.id !== exp.id) }),
              () => deleteExpense(exp.id),
            ),
        },
      ]);
    },
    [mutate],
  );

  const add = useCallback(async () => {
    // aceita "12,50" e "12.50"
    const amount = parseFloat(valor.replace(/\./g, '').replace(',', '.'));
    if (!desc.trim() || !Number.isFinite(amount) || amount <= 0) {
      Alert.alert('Faltou preencher', 'Informe uma descrição e um valor maior que zero.');
      return;
    }
    setDesc('');
    setValor('');
    try {
      const created = await createExpense({ desc: desc.trim(), amount, type: tipo });
      mutate((prev) => ({ ...prev, expenses: [created, ...prev.expenses] }), async () => {});
    } catch (e) {
      Alert.alert('Não consegui lançar', e instanceof Error ? e.message : 'Tente de novo.');
    }
  }, [desc, valor, tipo, mutate]);

  if (loading) return <Screen><Loading /></Screen>;

  const grupos: { titulo: string; cor: string; itens: Expense[] }[] = [
    { titulo: 'Fixos', cor: colors.blue, itens: fixos },
    { titulo: 'Variáveis', cor: colors.green, itens: variaveis },
  ];

  return (
    <Screen onRefresh={reload} refreshing={refreshing}>
      {!apiIsConfigured && (
        <Banner tone="warning" message="Dados de exemplo — configure EXPO_PUBLIC_API_URL no .env." />
      )}
      {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

      <Card>
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          TOTAL LANÇADO
        </Txt>
        <Txt variant="numericLarge" color={estourou ? colors.danger : colors.onSurface}>
          {money(total)}
        </Txt>
        <View style={{ marginTop: spacing.md, marginBottom: spacing.sm }}>
          <ProgressBar
            value={budget > 0 ? total / budget : 0}
            color={estourou ? colors.danger : colors.green}
            label={`Gasto: ${money(total)} de ${money(budget)}`}
          />
        </View>
        <Txt variant="callout" color={estourou ? colors.danger : colors.onSurfaceVariant}>
          {budget === 0
            ? 'Defina um orçamento no Perfil pra acompanhar o quanto sobra.'
            : estourou
              ? `${money(Math.abs(restante))} acima do orçamento de ${money(budget)}.`
              : `${money(restante)} disponíveis de ${money(budget)}.`}
        </Txt>
      </Card>

      <View style={styles.split}>
        {grupos.map((g) => (
          <Card key={g.titulo} style={styles.flex}>
            <View style={[styles.dot, { backgroundColor: g.cor }]} />
            <Txt variant="caption" color={colors.onSurfaceMuted} style={{ marginTop: spacing.sm }}>
              {g.titulo.toUpperCase()}
            </Txt>
            <Txt variant="numeric">{money(g.itens.reduce((s, e) => s + e.amount, 0))}</Txt>
          </Card>
        ))}
      </View>

      <SectionLabel>Novo lançamento</SectionLabel>
      <Card>
        <Input label="Descrição" placeholder="Ex.: Mercado" value={desc} onChangeText={setDesc} />
        <View style={{ height: spacing.md }} />
        <Input
          label="Valor (R$)"
          placeholder="0,00"
          value={valor}
          onChangeText={setValor}
          keyboardType="decimal-pad"
        />
        <View style={styles.chips}>
          {(['variavel', 'fixo'] as ExpenseType[]).map((t) => (
            <Chip key={t} label={TIPO_LABEL[t]} selected={tipo === t} onPress={() => setTipo(t)} />
          ))}
        </View>
        <Button label="Lançar gasto" icon="add" full onPress={add} />
      </Card>

      {grupos.map((g) => (
        <View key={g.titulo} style={styles.group}>
          <SectionLabel
            right={
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                {g.itens.length}
              </Txt>
            }
          >
            {g.titulo}
          </SectionLabel>
          <Card padded={false}>
            {g.itens.length === 0 ? (
              <View style={{ padding: spacing.lg }}>
                <EmptyState icon="receipt-outline" title={`Sem gastos ${g.titulo.toLowerCase()}`} />
              </View>
            ) : (
              g.itens.map((e, i) => (
                <View key={e.id}>
                  {i > 0 && <View style={styles.divider} />}
                  <View style={styles.row}>
                    <IconBadge
                      icon={e.type === 'fixo' ? 'repeat-outline' : 'cart-outline'}
                      color={g.cor}
                      size={34}
                    />
                    <Txt variant="bodyMedium" style={styles.flex} numberOfLines={1}>
                      {e.desc}
                    </Txt>
                    <Txt variant="numeric" color={colors.onSurfaceVariant}>
                      {money(e.amount)}
                    </Txt>
                    <Pressable
                      onPress={() => remove(e)}
                      hitSlop={12}
                      accessibilityRole="button"
                      accessibilityLabel={`Excluir ${e.desc}`}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.onSurfaceMuted} />
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </Card>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  split: { flexDirection: 'row', gap: spacing.md },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
  chips: { flexDirection: 'row', gap: spacing.sm, marginVertical: spacing.lg },
  group: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant, marginLeft: 62 },
});

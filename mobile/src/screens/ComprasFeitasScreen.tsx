import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Banner, Card, EmptyState, Input, Loading, Screen, SectionLabel, Txt } from '../components';
import { LinhaDoProduto } from '../components/LinhaDoProduto';
import { useResource } from '../data/useResource';
import { getCompras } from '../data/api';
import type { Compra } from '../data/types';
import { combina, itemCombina } from '../lib/compras';
import { dataDaCompra } from '../lib/dataDaCompra';
import { money } from '../lib/date';
import type { FinanceiroStackParamList } from '../navigation/types';
import { spacing, touch, useCores } from '../theme';

// Compras feitas (pedido do dono, 06/10): as notas lidas pelo QR, a mais
// recente primeiro. Tocar abre produto por produto. A busca procura o
// produto em TODAS as compras ("leite": onde e por quanto comprou) e a loja.

const LIMITE = 80;

export function ComprasFeitasScreen() {
  const colors = useCores();
  const navigation = useNavigation<NativeStackNavigationProp<FinanceiroStackParamList>>();
  const { data, loading, refreshing, error, clearError, reload } = useResource<Compra[]>(getCompras, []);
  const [busca, setBusca] = useState('');
  const buscando = busca.trim().length > 0;

  const produtos = useMemo(
    () =>
      buscando
        ? data.flatMap((c) => c.itens.filter((i) => itemCombina(i, busca)).map((item) => ({ item, compra: c })))
        : [],
    [data, busca, buscando],
  );
  const lojas = useMemo(
    () => (buscando ? data.filter((c) => combina(c.estabelecimento ?? '', busca)) : data),
    [data, busca, buscando],
  );

  if (loading && !data.length) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  return (
    <Screen onRefresh={reload} refreshing={refreshing}>
      {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

      {data.length === 0 ? (
        <Card>
          <EmptyState icon="receipt-outline" title="Nenhuma compra ainda" body="Leia o QR de um cupom fiscal pra ver os produtos aqui." />
        </Card>
      ) : (
        <>
          <Input
            placeholder="Procurar produto ou loja"
            value={busca}
            onChangeText={setBusca}
            returnKeyType="search"
            autoCorrect={false}
            clearButtonMode="while-editing"
          />

          {buscando && (
            <>
              <SectionLabel>{produtos.length === 1 ? '1 produto' : `${produtos.length} produtos`}</SectionLabel>
              {produtos.length === 0 ? (
                <Card>
                  <EmptyState icon="search-outline" title="Nenhum produto com esse nome" />
                </Card>
              ) : (
                <Card padded={false}>
                  {produtos.slice(0, LIMITE).map(({ item, compra }, i) => (
                    <LinhaDoProduto
                      key={item.id}
                      item={item}
                      primeira={i === 0}
                      onde={`${compra.estabelecimento ?? 'Loja'} · ${dataDaCompra(compra.date)}`}
                      onPress={() => navigation.navigate('Compra', { id: compra.id, busca })}
                    />
                  ))}
                </Card>
              )}
            </>
          )}

          {lojas.length > 0 && (
            <>
              {buscando && <SectionLabel>{lojas.length === 1 ? '1 compra' : `${lojas.length} compras`}</SectionLabel>}
              <Card padded={false}>
                {lojas.map((c, i) => (
                  <Pressable
                    key={c.id}
                    onPress={() => navigation.navigate('Compra', { id: c.id })}
                    accessibilityRole="button"
                    accessibilityLabel={`${c.estabelecimento ?? 'Compra'}, ${dataDaCompra(c.date)}`}
                    style={({ pressed }) => [
                      styles.linha,
                      i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
                      pressed && { backgroundColor: colors.surfaceHigh },
                    ]}
                  >
                    <Ionicons name="receipt-outline" size={20} color={colors.onSurfaceVariant} />
                    <View style={styles.textos}>
                      <Txt variant="bodyMedium" numberOfLines={1}>
                        {c.estabelecimento ?? 'Compra'}
                      </Txt>
                      <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
                        {dataDaCompra(c.date)} · {c.itens.length === 1 ? '1 produto' : `${c.itens.length} produtos`}
                      </Txt>
                    </View>
                    {c.total != null && <Txt variant="numeric">{money(Number(c.total))}</Txt>}
                    <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceMuted} />
                  </Pressable>
                ))}
              </Card>
            </>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    minHeight: touch.min + 8,
  },
  textos: { flex: 1, gap: 2 },
});

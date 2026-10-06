import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { Banner, Card, EmptyState, Input, Loading, Screen, SectionLabel, Txt } from '../components';
import { LinhaDoProduto } from '../components/LinhaDoProduto';
import { useResource } from '../data/useResource';
import { getCompras } from '../data/api';
import type { Compra } from '../data/types';
import { itemCombina } from '../lib/compras';
import { dataDaCompra } from '../lib/dataDaCompra';
import { money } from '../lib/date';
import type { FinanceiroStackParamList } from '../navigation/types';
import { spacing, useCores } from '../theme';

// Uma compra lida pelo QR, produto por produto, na ordem do cupom, com busca
// dentro dela (pedido do dono, 06/10).

export function CompraScreen() {
  const colors = useCores();
  const { params } = useRoute<RouteProp<FinanceiroStackParamList, 'Compra'>>();
  const { data, loading, refreshing, error, clearError, reload } = useResource<Compra[]>(getCompras, []);
  const [busca, setBusca] = useState(params.busca ?? '');

  const compra = data.find((c) => c.id === params.id);
  const itens = useMemo(
    () => [...(compra?.itens ?? [])].sort((a, b) => a.id - b.id).filter((i) => itemCombina(i, busca)),
    [compra, busca],
  );

  if (!compra) {
    return (
      <Screen>
        {loading ? <Loading /> : (
          <Card>
            <EmptyState icon="receipt-outline" title="Compra não encontrada" />
          </Card>
        )}
      </Screen>
    );
  }

  const total = compra.total != null ? Number(compra.total) : compra.itens.reduce((s, i) => s + Number(i.valorTotal), 0);

  return (
    <Screen onRefresh={reload} refreshing={refreshing}>
      {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

      <Card>
        <Txt variant="title" numberOfLines={1}>
          {compra.estabelecimento ?? 'Compra'}
        </Txt>
        <View style={styles.resumo}>
          <Txt variant="callout" color={colors.onSurfaceVariant}>
            {dataDaCompra(compra.date)} · {compra.itens.length === 1 ? '1 produto' : `${compra.itens.length} produtos`}
          </Txt>
          <Txt variant="numeric">{money(total)}</Txt>
        </View>
      </Card>

      <Input
        placeholder="Procurar nesta compra"
        value={busca}
        onChangeText={setBusca}
        returnKeyType="search"
        autoCorrect={false}
        clearButtonMode="while-editing"
      />

      {busca.trim() !== '' && <SectionLabel>{itens.length === 1 ? '1 produto' : `${itens.length} produtos`}</SectionLabel>}
      {itens.length === 0 ? (
        <Card>
          <EmptyState icon="search-outline" title="Nenhum produto com esse nome" />
        </Card>
      ) : (
        <Card padded={false}>
          {itens.map((item, i) => (
            <LinhaDoProduto key={item.id} item={item} primeira={i === 0} />
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  resumo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.xs },
});

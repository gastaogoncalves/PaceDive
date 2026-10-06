import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { money } from '../lib/date';
import { quantidadeDoItem, tipoDoItem, type ItemDaCompra } from '../lib/compras';
import { spacing, touch, useCores } from '../theme';

/**
 * Um produto da nota: o nome como veio no cupom, embaixo a quantidade × o
 * preço de cada (e o tipo, quando diz mais que o nome), e o total à direita.
 * `onde` troca o tipo pela loja e a data (na busca em todas as compras).
 */
export function LinhaDoProduto({
  item,
  onde,
  primeira,
  onPress,
}: {
  item: ItemDaCompra;
  onde?: string;
  primeira: boolean;
  onPress?: () => void;
}) {
  const colors = useCores();
  const qtd = quantidadeDoItem(item);
  const legenda = [qtd ? `${qtd} × ${money(Number(item.valorUnitario))}` : '', onde ?? tipoDoItem(item) ?? '']
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [
        styles.linha,
        !primeira && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
        pressed && { backgroundColor: colors.surfaceHigh },
      ]}
    >
      <View style={styles.textos}>
        <Txt variant="body" numberOfLines={1}>
          {item.descricao}
        </Txt>
        {!!legenda && (
          <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
            {legenda}
          </Txt>
        )}
      </View>
      <Txt variant="numeric">{money(Number(item.valorTotal))}</Txt>
      {onPress && <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceMuted} />}
    </Pressable>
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

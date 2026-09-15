import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card, IconBadge, Screen, Txt } from '../components';
import { blockColor, spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import type { MaisStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<MaisStackParamList, 'MaisHome'>;

const criarItens = (colors: Paleta): {
  route: keyof MaisStackParamList;
  label: string;
  sub: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}[] => [
  { route: 'Compras', label: 'Lista de compras', sub: 'O que falta comprar', icon: 'cart-outline', color: colors.green },
  { route: 'LeitorNota', label: 'Ler nota fiscal', sub: 'Escanear o QR do cupom', icon: 'scan-outline', color: colors.blue },
  { route: 'Wishlist', label: 'Wishlist', sub: 'O que quero comprar', icon: 'gift-outline', color: colors.pink },
  { route: 'Calendario', label: 'Calendário', sub: 'Compromissos e prazos', icon: 'calendar-outline', color: blockColor.calendario },
  { route: 'Notas', label: 'Notas', sub: 'Anotações e resumos', icon: 'document-text-outline', color: blockColor.notas },
];

export function MaisScreen({ navigation }: Props) {
  const colors = useCores();
  const ITENS = criarItens(colors);
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  return (
    <Screen>
      <Card padded={false}>
        {ITENS.map((item, i) => (
          <View key={item.route}>
            {i > 0 && <View style={styles.divider} />}
            <Pressable
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceHigh }]}
              onPress={() => navigation.navigate(item.route as never)}
              accessibilityRole="button"
              accessibilityLabel={item.label}
            >
              <IconBadge icon={item.icon} color={item.color} size={38} />
              <View style={styles.texts}>
                <Txt variant="bodyMedium">{item.label}</Txt>
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  {item.sub}
                </Txt>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceMuted} />
            </Pressable>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    minHeight: touch.min + 12,
  },
  texts: { flex: 1, gap: 2 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant, marginLeft: 66 },
});

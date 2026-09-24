import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Txt } from './Txt';
import { radius, spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

interface Props {
  label: string;
  selected?: boolean;
  /** Sem onPress, vira só um rótulo (não tocável). */
  onPress?: () => void;
  /** Bolinha de identidade da categoria. */
  dotColor?: string;
}

export function Chip({ label, selected, onPress, dotColor }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const content = (
    <>
      {dotColor && <View style={[styles.dot, { backgroundColor: dotColor }]} />}
      <Txt variant="caption" color={selected ? colors.onPrimary : colors.onSurfaceVariant}>
        {label}
      </Txt>
    </>
  );

  // View não aceita style como função (só Pressable aceita), então os dois casos
  // são ramos separados em vez de um componente dinâmico.
  if (!onPress) {
    return <View style={[styles.chip, selected && styles.selected]}>{content}</View>;
  }

  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.chip, selected && styles.selected, pressed && { opacity: 0.7 }]}
    >
      {content}
    </Pressable>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    minHeight: touch.dense - 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceHigh,
  },
  // Selecionado é o laranja da marca, cheio, com texto branco no tema claro.
  //
  // Era o `primaryContainer` — um pêssego com texto laranja escuro. Pêssego é
  // um degrau tão pequeno acima do cinza do chip normal que "escolhido" e "não
  // escolhido" quase não se distinguiam, e o texto escuro sobre ele lia como
  // marrom.
  selected: { backgroundColor: colors.primary },
  dot: { width: 8, height: 8, borderRadius: 4 },
});

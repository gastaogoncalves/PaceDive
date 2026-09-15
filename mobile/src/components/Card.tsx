import React, { PropsWithChildren } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

interface Props {
  style?: ViewStyle;
  /** 'high' pro card que fica sobre outro card (ex.: linha destacada dentro de uma lista). */
  level?: 'low' | 'default' | 'high';
  padded?: boolean;
}

// Hierarquia por elevação tonal (Material 3) em vez de borda — a borda antiga
// tinha 1.16:1 contra o próprio card, ou seja, era invisível na prática.
export function Card({
  children,
  style,
  level = 'default',
  padded = true,
}: PropsWithChildren<Props>) {
  const colors = useCores();
  const bg =
    level === 'low'
      ? colors.surfaceLow
      : level === 'high'
        ? colors.surfaceHigh
        : colors.surfaceContainer;

  return (
    <View style={[styles.card, { backgroundColor: bg }, padded && styles.padded, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, overflow: 'hidden' },
  padded: { padding: spacing.lg },
});

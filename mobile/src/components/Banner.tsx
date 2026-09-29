import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { radius, spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { comAlfa } from '../theme/tonal';

type Tone = 'warning' | 'danger' | 'info';

interface Props {
  tone?: Tone;
  message: string;
  onDismiss?: () => void;
  onRetry?: () => void;
}

// Antes, uma falha de API sumia em silêncio (o toggle só voltava sozinho).
export function Banner({ tone = 'warning', message, onDismiss, onRetry }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const color = { warning: colors.warning, danger: colors.danger, info: colors.primaryText }[tone];
  const icon = {
    warning: 'cloud-offline-outline',
    danger: 'alert-circle',
    info: 'information-circle-outline',
  }[tone] as keyof typeof Ionicons.glyphMap;

  return (
    <View
      style={[styles.wrap, { borderColor: color, backgroundColor: tone === 'info' ? colors.surfaceContainer : comAlfa(color, 0.08) }]}
      accessibilityRole="alert"
    >
      <Ionicons name={icon} size={18} color={color} />
      <Txt variant="callout" color={colors.onSurface} style={styles.msg}>
        {message}
      </Txt>
      {onRetry && (
        <Pressable onPress={onRetry} hitSlop={12} accessibilityRole="button" accessibilityLabel="Tentar de novo">
          <Txt variant="caption" color={color}>
            Tentar
          </Txt>
        </Pressable>
      )}
      {onDismiss && (
        <Pressable onPress={onDismiss} hitSlop={12} accessibilityRole="button" accessibilityLabel="Dispensar aviso">
          <Ionicons name="close" size={18} color={colors.onSurfaceMuted} />
        </Pressable>
      )}
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceContainer,
    borderLeftWidth: 3,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    minHeight: touch.dense,
  },
  msg: { flex: 1 },
});

import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { colors, radius, spacing, touch } from '../theme';

type Tone = 'warning' | 'danger' | 'info';

interface Props {
  tone?: Tone;
  message: string;
  onDismiss?: () => void;
  onRetry?: () => void;
}

// Antes, uma falha de API sumia em silêncio (o toggle só voltava sozinho).
export function Banner({ tone = 'warning', message, onDismiss, onRetry }: Props) {
  const color = { warning: colors.warning, danger: colors.danger, info: colors.primary }[tone];
  const icon = {
    warning: 'cloud-offline-outline',
    danger: 'alert-circle-outline',
    info: 'information-circle-outline',
  }[tone] as keyof typeof Ionicons.glyphMap;

  return (
    <View style={[styles.wrap, { borderColor: color }]} accessibilityRole="alert">
      <Ionicons name={icon} size={18} color={color} />
      <Txt variant="callout" color={colors.onSurfaceVariant} style={styles.msg}>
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

const styles = StyleSheet.create({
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

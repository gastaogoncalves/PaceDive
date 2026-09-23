import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Txt } from './Txt';
import { radius, spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface Props {
  label?: string;
  onPress: () => void;
  variant?: Variant;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  full?: boolean;
  style?: ViewStyle;
  /** Rótulo pro leitor de tela quando o botão é só ícone. */
  a11yLabel?: string;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  full,
  style,
  a11yLabel,
}: Props) {
  const colors = useCores();
  const isOff = disabled || loading;
  const bg = {
    primary: colors.primary,
    secondary: colors.surfaceHigh,
    ghost: 'transparent',
    danger: 'transparent',
  }[variant];
  const fg = {
    primary: colors.onPrimary,
    secondary: colors.onSurface,
    // O fantasma é TEXTO sobre a superfície, então vai no tom legível da
    // marca, e não no vivo — que é calibrado pra ícone e preenchimento.
    ghost: colors.primaryText,
    danger: colors.danger,
  }[variant];

  return (
    <Pressable
      onPress={() => {
        if (isOff) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      disabled={isOff}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel ?? label}
      accessibilityState={{ disabled: !!isOff, busy: !!loading }}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: bg },
        full && styles.full,
        !label && styles.iconOnly,
        pressed && styles.pressed,
        isOff && styles.off,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <View style={styles.row}>
          {icon && <Ionicons name={icon} size={18} color={fg} />}
          {label && (
            <Txt variant="bodyMedium" color={fg}>
              {label}
            </Txt>
          )}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touch.min, // 48 — antes o botão "+" tinha 32x32
    minWidth: touch.min,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconOnly: { paddingHorizontal: 0 },
  full: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pressed: { opacity: 0.7 },
  off: { opacity: 0.45 },
});

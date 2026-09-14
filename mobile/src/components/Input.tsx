import React from 'react';
import { StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { Txt } from './Txt';
import { colors, radius, spacing, touch, type } from '../theme';

interface Props extends TextInputProps {
  label?: string;
  hint?: string;
  /** Só quando o campo divide uma LINHA com outro elemento (ex.: input + botão). */
  flexible?: boolean;
}

export function Input({ label, hint, flexible, style, ...rest }: Props) {
  return (
    <View style={[styles.wrap, flexible && styles.flexible]}>
      {label && (
        <Txt variant="caption" color={colors.onSurfaceVariant}>
          {label}
        </Txt>
      )}
      <TextInput
        // era colors.ink3 (#766F82) = 3.56:1, reprovava AA
        placeholderTextColor={colors.onSurfaceMuted}
        accessibilityLabel={label ?? rest.placeholder}
        style={[styles.input, style]}
        {...rest}
      />
      {hint && (
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          {hint}
        </Txt>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  flexible: { flex: 1 },
  input: {
    ...type.body,
    color: colors.onSurface,
    backgroundColor: colors.surfaceHigh,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: touch.min,
    paddingVertical: spacing.sm,
  },
});

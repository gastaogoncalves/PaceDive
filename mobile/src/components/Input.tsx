import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { radius, spacing, touch, type, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

interface Props extends TextInputProps {
  label?: string;
  hint?: string;
  /** Só quando o campo divide uma LINHA com outro elemento (ex.: input + botão). */
  flexible?: boolean;
}

export function Input({ label, hint, flexible, style, secureTextEntry, ...rest }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  // Campo de senha sem olho é um convite a errar e não saber por quê — ainda
  // mais com teclado de celular, que troca letra sozinho.
  const [revelado, setRevelado] = useState(false);
  const ehSenha = !!secureTextEntry;

  return (
    <View style={[styles.wrap, flexible && styles.flexible]}>
      {label && (
        <Txt variant="caption" color={colors.onSurfaceVariant}>
          {label}
        </Txt>
      )}

      <View style={styles.campo}>
        <TextInput
          // era colors.ink3 (#766F82) = 3.56:1, reprovava AA
          placeholderTextColor={colors.onSurfaceMuted}
          accessibilityLabel={label ?? rest.placeholder}
          secureTextEntry={ehSenha && !revelado}
          style={[styles.input, ehSenha && styles.comOlho, style]}
          {...rest}
        />

        {ehSenha && (
          <Pressable
            onPress={() => setRevelado((v) => !v)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={revelado ? 'Ocultar senha' : 'Mostrar senha'}
            accessibilityState={{ selected: revelado }}
            style={styles.olho}
          >
            <Ionicons
              name={revelado ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={colors.onSurfaceVariant}
            />
          </Pressable>
        )}
      </View>

      {hint && (
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          {hint}
        </Txt>
      )}
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  wrap: { gap: spacing.xs },
  flexible: { flex: 1 },
  campo: { justifyContent: 'center' },
  input: {
    ...type.body,
    color: colors.onSurface,
    backgroundColor: colors.surfaceHigh,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: touch.min,
    paddingVertical: spacing.sm,
  },
  // espaço pro olho não cobrir o texto digitado
  comOlho: { paddingRight: touch.min },
  olho: {
    position: 'absolute',
    right: spacing.sm,
    height: touch.min,
    width: touch.min - spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

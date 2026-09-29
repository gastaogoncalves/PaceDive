import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { radius, spacing, touch, type, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { SAIDA } from '../lib/movimento';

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
  const risco = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(risco, { toValue: revelado ? 1 : 0, duration: 300, easing: SAIDA, useNativeDriver: true }).start();
  }, [revelado, risco]);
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
            {/* Mostrando a senha, um risco diagonal se desenha sobre o olho
                (300 ms) — aprovado na prévia do dono. */}
            <Ionicons name="eye-outline" size={20} color={colors.onSurfaceVariant} />
            <Animated.View
              pointerEvents="none"
              style={[
                styles.risco,
                {
                  backgroundColor: colors.onSurfaceVariant,
                  transformOrigin: 'left',
                  transform: [{ rotate: '45deg' }, { scaleX: risco }],
                },
              ]}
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
  // O risco sobre o olho: 20 px na diagonal, começando no canto de cima à
  // esquerda do ícone (40×48 de alvo, ícone de 20 no meio).
  risco: { position: 'absolute', left: 10, top: 13, width: 28, height: 2, borderRadius: 1 },
  olho: {
    position: 'absolute',
    right: spacing.sm,
    height: touch.min,
    width: touch.min - spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { radius, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

interface Props {
  checked: boolean;
  onToggle: () => void;
  label: string;
}

// A caixa continua com 22px visuais, mas a área tocável vai a 44 via hitSlop —
// o truque recomendado pra não engordar o layout e ainda passar no mínimo de toque.
export function Checkbox({ checked, onToggle, label }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onToggle();
      }}
      hitSlop={(touch.dense - 22) / 2}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      style={({ pressed }) => [styles.box, checked && styles.on, pressed && { opacity: 0.6 }]}
    >
      {checked && <Ionicons name="checkmark" size={14} color={colors.onPrimary} />}
    </Pressable>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  box: {
    width: 22,
    height: 22,
    borderRadius: radius.sm - 3,
    borderWidth: 2,
    borderColor: colors.outline, // 3.8:1 — antes era hairline a 1.16:1
    alignItems: 'center',
    justifyContent: 'center',
  },
  on: { backgroundColor: colors.primary, borderColor: colors.primary },
});

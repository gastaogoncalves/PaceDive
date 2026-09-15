import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { radius, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { gifUrlFor } from '../data/exercises';

interface Props {
  /** Nome do arquivo .gif no dataset, ou null pra exercício sem animação. */
  gif: string | null;
  size?: number;
  label?: string;
}

// Os GIFs têm fundo branco (vêm assim do Gym visual), então a moldura é clara
// de propósito — em cima do fundo escuro do app ficaria um retângulo branco solto.
export function ExerciseGif({ gif, size = 64, label }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  if (!gif) {
    return (
      <View style={[styles.frame, styles.empty, { width: size, height: size }]}>
        <Ionicons name="barbell-outline" size={size * 0.4} color={colors.onSurfaceMuted} />
      </View>
    );
  }

  return (
    <Image
      source={{ uri: gifUrlFor(gif) }}
      style={[styles.frame, { width: size, height: size }]}
      contentFit="contain"
      transition={150}
      cachePolicy="disk"
      accessibilityLabel={label ? `Animação do exercício ${label}` : 'Animação do exercício'}
    />
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  frame: { borderRadius: radius.md, backgroundColor: '#FFFFFF' },
  empty: {
    backgroundColor: colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

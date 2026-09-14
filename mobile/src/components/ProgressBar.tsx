import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius } from '../theme';

interface Props {
  /** 0 a 1 (aceita >1; a barra satura e troca de cor). */
  value: number;
  color?: string;
  label: string;
}

export function ProgressBar({ value, color = colors.primary, label }: Props) {
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
    >
      <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceHighest,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: radius.pill },
});

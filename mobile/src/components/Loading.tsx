import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

export function Loading() {
  const colors = useCores();
  return (
    <View style={styles.wrap} accessibilityLabel="Carregando" accessibilityRole="progressbar">
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xxxl * 2 },
});

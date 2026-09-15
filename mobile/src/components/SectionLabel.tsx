import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Txt } from './Txt';
import { spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

interface Props {
  children: string;
  /** Conteúdo à direita (contador, botão "ver tudo"). */
  right?: React.ReactNode;
}

export function SectionLabel({ children, right }: Props) {
  const colors = useCores();
  return (
    <View style={styles.row}>
      <Txt variant="overline" color={colors.onSurfaceMuted} accessibilityRole="header">
        {children}
      </Txt>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
});

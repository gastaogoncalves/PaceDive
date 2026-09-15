import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { Button } from './Button';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

interface Props {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
}

// Antes o vazio era um "Nada por aqui." em itálico cinza que reprovava contraste.
export function EmptyState({ icon, title, body, actionLabel, onAction }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  return (
    <View style={styles.wrap}>
      <View style={styles.icon}>
        <Ionicons name={icon} size={22} color={colors.onSurfaceVariant} />
      </View>
      <Txt variant="subheading" center>
        {title}
      </Txt>
      {body && (
        <Txt variant="callout" color={colors.onSurfaceVariant} center>
          {body}
        </Txt>
      )}
      {actionLabel && onAction && (
        <Button label={actionLabel} onPress={onAction} variant="secondary" />
      )}
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  icon: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
});

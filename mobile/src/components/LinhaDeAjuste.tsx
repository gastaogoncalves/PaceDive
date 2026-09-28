import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { radius, spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

type Icone = keyof typeof Ionicons.glyphMap;

/**
 * Ícone de linha de ajuste: neutro. Cor aqui só diria "é um ícone" — e cor
 * tem que dizer alguma coisa (diretriz do dono). A exceção é o perigo (Sair).
 */
export function IconeNeutro({ icone, perigo }: { icone: Icone; perigo?: boolean }) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  return (
    <View style={styles.icone}>
      <Ionicons name={icone} size={19} color={perigo ? colors.danger : colors.onSurfaceVariant} />
    </View>
  );
}

/** A caixa que agrupa linhas de ajuste. */
export function ListaDeAjustes({ children }: { children: React.ReactNode }) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  return <View style={styles.lista}>{children}</View>;
}

/**
 * Uma linha de ajuste: ícone neutro, título, legenda, detalhe à direita e a
 * seta. `direita` troca o detalhe+seta por outro controle (chave, seletor).
 */
export function LinhaDeAjuste({
  icone,
  titulo,
  legenda,
  detalhe,
  onPress,
  perigo,
  direita,
  acessibilidade,
  selo,
}: {
  icone: Icone;
  titulo: string;
  legenda?: string;
  detalhe?: string;
  onPress?: () => void;
  perigo?: boolean;
  direita?: React.ReactNode;
  acessibilidade?: { role?: 'button' | 'switch'; checked?: boolean };
  /** Quantas novidades ("+1"): um selo laranja antes da seta. */
  selo?: number;
}) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={acessibilidade?.role ?? 'button'}
      accessibilityState={acessibilidade?.checked !== undefined ? { checked: acessibilidade.checked } : undefined}
      style={({ pressed }) => [styles.linha, pressed && onPress && { backgroundColor: colors.surfaceHigh }]}
    >
      <IconeNeutro icone={icone} perigo={perigo} />
      <View style={styles.flex}>
        <Txt variant="bodyMedium" color={perigo ? colors.danger : colors.onSurface}>
          {titulo}
        </Txt>
        {legenda ? (
          <Txt variant="caption" color={colors.onSurfaceMuted}>
            {legenda}
          </Txt>
        ) : null}
      </View>
      {direita ?? (
        <>
          {selo ? (
            <View style={styles.selo} accessibilityLabel={`${selo} ${selo === 1 ? 'novidade' : 'novidades'}`}>
              <Txt variant="caption" color={colors.onPrimary}>
                {`+${selo}`}
              </Txt>
            </View>
          ) : null}
          {detalhe ? (
            <Txt variant="callout" color={colors.onSurfaceVariant}>
              {detalhe}
            </Txt>
          ) : null}
          {onPress && !perigo && <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceMuted} />}
        </>
      )}
    </Pressable>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    flex: { flex: 1 },
    selo: {
      minWidth: 28,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.pill,
      backgroundColor: colors.primary,
      alignItems: 'center',
    },
    icone: {
      width: 36,
      height: 36,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceHigh,
      alignItems: 'center',
      justifyContent: 'center',
    },
    lista: {
      backgroundColor: colors.surfaceContainer,
      borderRadius: radius.xl,
      paddingVertical: spacing.xs,
      overflow: 'hidden',
    },
    linha: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: touch.min + 12,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
  });

import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import type { Conquista } from '../lib/perfil';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Uma prateleira que rola de lado: as conquistas feitas acesas, e a próxima de
// cada trilha apagada, com quanto falta. Usada no seu Perfil e no de um amigo.
export function PrateleiraDeConquistas({ marcos }: { marcos: Conquista[] }) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.prateleira}>
      {marcos.map((c) => (
        <View key={c.id} style={styles.medalha}>
          <View style={[styles.selo, c.feita ? styles.seloFeito : styles.seloPendente]}>
            <Ionicons
              name={c.icone as keyof typeof Ionicons.glyphMap}
              size={24}
              color={c.feita ? colors.onPrimary : colors.onSurfaceMuted}
            />
          </View>
          <Txt variant="caption" center numberOfLines={2} color={c.feita ? colors.onSurface : colors.onSurfaceMuted}>
            {c.titulo}
          </Txt>
          {!c.feita && (
            <View style={styles.trilhaProgresso}>
              <View style={[styles.progresso, { width: `${Math.min(100, (c.atual / c.alvo) * 100)}%` }]} />
            </View>
          )}
        </View>
      ))}
    </ScrollView>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    prateleira: { gap: spacing.md, paddingRight: spacing.lg },
    medalha: {
      width: 96,
      alignItems: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.lg,
      backgroundColor: colors.surfaceContainer,
    },
    selo: { width: 52, height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
    seloPendente: {
      backgroundColor: colors.surfaceHigh,
      borderWidth: 1.5,
      borderColor: colors.outlineVariant,
      borderStyle: 'dashed',
    },
    trilhaProgresso: {
      width: '80%',
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.surfaceHigh,
      overflow: 'hidden',
      marginTop: 2,
    },
    progresso: { height: 4, backgroundColor: colors.primary },
    // Laranja = conquistado. É a única cor da prateleira: diz "já tem".
    seloFeito: { backgroundColor: colors.primary },
  });

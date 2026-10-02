import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import type { Conquista } from '../lib/perfil';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Conquistas: UM cartão por trilha (treinos, semanas, tarefas, medições),
// numa grade parada de 2 colunas. Simetria: todo cartão tem as mesmas
// linhas na mesma altura — título, próximo passo, barra.

interface Trilha {
  icone: string;
  feita: Conquista | null;
  proxima: Conquista | null;
}

function porTrilha(marcos: Conquista[]): Trilha[] {
  const trilhas = new Map<string, Trilha>();
  for (const c of marcos) {
    const t = trilhas.get(c.icone) ?? { icone: c.icone, feita: null, proxima: null };
    if (c.feita) t.feita = c;
    else t.proxima = c;
    trilhas.set(c.icone, t);
  }
  return [...trilhas.values()];
}

export function PrateleiraDeConquistas({ marcos, carregando = false }: { marcos: Conquista[]; carregando?: boolean }) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  if (carregando) {
    // Os 4 cartões no tamanho final, vazios: as linhas ficam na mesma altura
    // e nada pula quando os números chegam.
    return (
      <View style={styles.grade} accessibilityLabel="Carregando conquistas">
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={styles.cartao}>
            <View style={[styles.selo, styles.seloPendente]} />
            <Txt variant="callout"> </Txt>
            <Txt variant="caption"> </Txt>
            <View style={styles.trilho} />
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={styles.grade}>
      {porTrilha(marcos).map((t) => {
        const conquistou = !!t.feita;
        const p = t.proxima;
        // Medalha pintada = conquistou: a barra fica CHEIA (barra pela metade
        // com medalha pintada parecia contraditório). O caminho até o
        // próximo vai no texto ("próximo: 10 treinos").
        const fracao = conquistou || !p ? 1 : Math.min(1, p.atual / p.alvo);
        return (
          <View key={t.icone} style={styles.cartao}>
            <View style={[styles.selo, conquistou ? styles.seloFeito : styles.seloPendente]}>
              <Ionicons
                name={t.icone as keyof typeof Ionicons.glyphMap}
                size={22}
                color={conquistou ? colors.onPrimary : colors.onSurfaceMuted}
              />
            </View>
            <Txt
              variant="callout"
              center
              numberOfLines={1}
              adjustsFontSizeToFit
              color={conquistou ? colors.onSurface : colors.onSurfaceMuted}
            >
              {t.feita?.titulo ?? p?.titulo ?? ''}
            </Txt>
            <Txt variant="caption" center numberOfLines={1} adjustsFontSizeToFit color={colors.onSurfaceMuted}>
              {p ? (conquistou ? `próximo: ${p.titulo}` : `${p.atual}/${p.alvo}`) : 'completo'}
            </Txt>
            <View style={styles.trilho}>
              <View style={[styles.progresso, { width: `${fracao * 100}%` }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    grade: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    cartao: {
      width: '48.5%',
      alignItems: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.md,
      borderRadius: radius.lg,
      backgroundColor: colors.surfaceContainer,
    },
    selo: {
      width: 48,
      height: 48,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.xs,
    },
    seloPendente: {
      backgroundColor: colors.surfaceHigh,
      borderWidth: 1.5,
      borderColor: colors.outlineVariant,
      borderStyle: 'dashed',
    },
    // Laranja = conquistado. É a única cor da grade: diz "já tem".
    seloFeito: { backgroundColor: colors.primary },
    trilho: {
      width: '70%',
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.surfaceHigh,
      overflow: 'hidden',
      marginTop: spacing.xs,
    },
    progresso: { height: 4, backgroundColor: colors.primary },
  });

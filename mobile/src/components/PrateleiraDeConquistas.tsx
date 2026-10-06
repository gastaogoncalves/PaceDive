import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { MedalhaDeAgua } from './MedalhaDeAgua';
import type { Conquista } from '../lib/perfil';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Conquistas: UM cartão por trilha (treinos, semanas, tarefas, medições),
// numa grade parada de 2 colunas. Simetria: todo cartão tem as mesmas
// linhas na mesma altura — medalha de água, título, quanto falta.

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
            <View style={styles.seloVazio} />
            <Txt variant="callout"> </Txt>
            <Txt variant="caption"> </Txt>
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={styles.grade}>
      {porTrilha(marcos).map((t) => {
        // Só o que falta (pedido do dono, 06/10): a próxima de cada trilha,
        // com a medalha enchendo de água até onde você chegou. Trilha toda
        // feita mostra a última, cheia.
        const alvo = t.proxima ?? t.feita;
        if (!alvo) return null;
        const completa = !t.proxima;
        const fracao = completa ? 1 : Math.min(1, alvo.atual / alvo.alvo);
        const unidade = t.icone === 'flame' ? ' semanas' : '';
        return (
          <View key={t.icone} style={styles.cartao}>
            <MedalhaDeAgua progresso={fracao} icone={t.icone as keyof typeof Ionicons.glyphMap} />
            <Txt variant="callout" center numberOfLines={1} adjustsFontSizeToFit>
              {alvo.titulo}
            </Txt>
            <Txt variant="caption" center numberOfLines={1} adjustsFontSizeToFit color={colors.onSurfaceMuted}>
              {completa ? 'completo' : `${alvo.atual} de ${alvo.alvo}${unidade} · faltam ${alvo.alvo - alvo.atual}`}
            </Txt>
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
    // Do tamanho da medalha (88): nada pula quando os números chegam.
    seloVazio: { width: 88, height: 88, borderRadius: 44, borderWidth: 2.5, borderColor: colors.outlineVariant },
  });

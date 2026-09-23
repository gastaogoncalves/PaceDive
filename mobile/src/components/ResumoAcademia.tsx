import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Txt } from './Txt';
import { Card } from './Card';
import { WORKOUT_DAY_LABEL, type WorkoutDay, type WorkoutLog } from '../data/types';
import { calcularProgresso } from '../lib/treino';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { Alerta as Alert } from './Dialogo';

// Indexado por getDay(): 0 é domingo.
const LETRA_DIA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

/**
 * A letra do dia sai da DATA, não da posição na lista.
 *
 * Antes era `LETRA_DIA[i]`, com i sendo a posição entre os últimos 7 dias —
 * o que só acerta se a janela sempre começar numa segunda. Como ela termina
 * HOJE e anda junto com o calendário, as letras iam escorregando: 23/09/2026 é
 * quarta e aparecia como domingo.
 *
 * O meio-dia no parse é de propósito: "2026-09-23" sozinho é lido como UTC, e
 * em fuso negativo isso volta um dia.
 */
const letraDoDia = (iso: string) => LETRA_DIA[new Date(`${iso}T12:00:00`).getDay()];

interface Props {
  logs: WorkoutLog[];
  onRegistrar: (day: WorkoutDay, data?: string) => void;
  /** Desfaz o registro daquele dia. */
  onApagar?: (id: number) => void;
  onAbrir: () => void;
}

// Resumo da academia na tela Hoje: o que treinar, se já treinou, a sequência
// e a semana. Um toque registra o treino — sem abrir outra tela, porque
// registrar tem que ser mais fácil do que não registrar.
export function ResumoAcademia({ logs, onRegistrar, onApagar, onAbrir }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const p = calcularProgresso(logs);
  const jaTreinou = p.treinouHoje !== null;

  return (
    <Card>
      <View style={styles.topo}>
        <View style={styles.flex}>
          <Txt variant="caption" color={colors.onSurfaceMuted}>
            ACADEMIA
          </Txt>
          <Txt variant="title">
            {jaTreinou ? WORKOUT_DAY_LABEL[p.treinouHoje!].split(' ')[0] : WORKOUT_DAY_LABEL[p.sugestao].split(' ')[0]}
          </Txt>
          <Txt variant="caption" color={jaTreinou ? colors.success : colors.onSurfaceVariant}>
            {jaTreinou ? 'treino de hoje registrado' : 'sugestão de hoje'}
          </Txt>
        </View>

        {p.sequencia > 0 && (
          <View style={styles.sequencia}>
            <Ionicons name="flame" size={16} color={colors.warning} />
            <Txt variant="numeric" color={colors.warning}>
              {p.sequencia}
            </Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              {p.sequencia === 1 ? 'dia' : 'dias'}
            </Txt>
          </View>
        )}
      </View>

      {/* últimos 7 dias: preenchido = treinou */}
      <View style={styles.semana}>
        {p.ultimos7.map((d, i) => {
          const log = logs.find((l) => l.date === d.data);
          return (
            <Pressable
              key={d.data}
              style={styles.diaCol}
              accessibilityRole="button"
              accessibilityLabel={
                d.day ? `Treino de ${d.data} registrado. Tocar pra desfazer.` : `Marcar treino em ${d.data}`
              }
              onPress={() => {
                const dia = d.data.split('-').reverse().slice(0, 2).join('/');
                if (log) {
                  Alert.alert('Desfazer treino', `Remover o treino de ${dia}?`, [
                    { text: 'Cancelar', style: 'cancel' },
                    { text: 'Remover', style: 'destructive', onPress: () => onApagar?.(log.id) },
                  ]);
                  return;
                }
                // Pergunta QUAL treino, não só "treinou?".
                //
                // Antes registrava sempre o sugerido pela sequência — e quem
                // furou a ordem (começou a semana no braço, não no peito) não
                // tinha como corrigir: o dia ficava marcado com o treino
                // errado, e o histórico mentia.
                //
                // O sugerido vem primeiro, porque na maioria das vezes é ele.
                const ordem: WorkoutDay[] = [
                  p.sugestao,
                  ...(['push', 'pull', 'legs'] as WorkoutDay[]).filter((x) => x !== p.sugestao),
                ];
                Alert.alert(
                  `Treino de ${dia}`,
                  'Qual você fez?',
                  [
                    ...ordem.map((dia2) => ({
                      text: WORKOUT_DAY_LABEL[dia2],
                      onPress: () => onRegistrar(dia2, d.data),
                    })),
                    { text: 'Cancelar', style: 'cancel' as const },
                  ],
                );
              }}
            >
              <View style={[styles.dia, d.day ? styles.diaFeito : styles.diaVazio]}>
                {d.day && <Ionicons name="checkmark" size={12} color={colors.onPrimary} />}
              </View>
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                {letraDoDia(d.data)}
              </Txt>
            </Pressable>
          );
        })}
      </View>

      <Txt variant="caption" color={colors.onSurfaceVariant} style={{ marginTop: spacing.sm }}>
        {p.feitosNaSemana === 0
          ? 'Nenhum treino esta semana ainda.'
          : `${p.feitosNaSemana} ${p.feitosNaSemana === 1 ? 'treino' : 'treinos'} nesta semana.`}
      </Txt>

      {!jaTreinou && (
        <Pressable
          onPress={() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            onRegistrar(p.sugestao);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Registrar treino de ${WORKOUT_DAY_LABEL[p.sugestao]}`}
          style={({ pressed }) => [styles.registrar, pressed && { opacity: 0.75 }]}
        >
          <Ionicons name="checkmark-circle" size={18} color={colors.onPrimary} />
          <Txt variant="bodyMedium" color={colors.onPrimary}>
            Treinei hoje
          </Txt>
        </Pressable>
      )}

      <Pressable onPress={onAbrir} hitSlop={8} accessibilityRole="button" style={styles.verTreino}>
        <Txt variant="caption" color={colors.primary}>
          Ver os exercícios
        </Txt>
        <Ionicons name="chevron-forward" size={14} color={colors.primary} />
      </Pressable>
    </Card>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  flex: { flex: 1 },
  topo: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  sequencia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.surfaceHigh,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  semana: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.lg },
  diaCol: { alignItems: 'center', gap: spacing.xs },
  dia: { width: 28, height: 28, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  diaFeito: { backgroundColor: colors.primary },
  diaVazio: { backgroundColor: colors.surfaceHigh },
  registrar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    marginTop: spacing.lg,
  },
  verTreino: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
});

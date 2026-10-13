import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { Card } from './Card';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { corNaTela } from '../lib/coresDeEvento';
import { addDays, weekdayIndex } from '../lib/date';
import type { AppEvent } from '../data/types';

// Os próximos 7 dias da Home (2.65.0), sem título (pedido do dono): letra do
// dia, número (hoje com contorno laranja, feriado pontilhado, o tocado
// escuro) e um pontinho na cor do 1º compromisso. Embaixo, UMA linha com o
// compromisso do dia tocado, o "+" (novo compromisso) e o "›" (o mês).

const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

interface Props {
  hoje: string;
  /** "HH:MM" de agora — o compromisso de hoje que já passou não é o "próximo". */
  agora: string;
  /** Compromissos dos 7 dias, já com as repetições abertas. */
  eventos: AppEvent[];
  feriados: Set<string>;
  escolhido: string;
  aoEscolher: (dia: string) => void;
  aoNovo: () => void;
  aoAbrirMes: () => void;
}

export function FaixaDaSemana({ hoje, agora, eventos, feriados, escolhido, aoEscolher, aoNovo, aoAbrirMes }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const dias = Array.from({ length: 7 }, (_, i) => addDays(hoje, i));

  const doDia = (d: string) =>
    eventos
      .filter((e) => e.date === d)
      .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));

  const lista = doDia(escolhido);
  const proximo = escolhido === hoje ? lista.find((e) => !e.time || e.time >= agora) ?? lista[lista.length - 1] : lista[0];

  return (
    <Card>
      <View style={styles.dias}>
        {dias.map((d) => {
          const primeiro = doDia(d)[0];
          const eHoje = d === hoje;
          const tocado = d === escolhido && !eHoje;
          const feriado = feriados.has(d) && !eHoje && !tocado;
          return (
            <Pressable
              key={d}
              onPress={() => aoEscolher(d)}
              style={styles.dia}
              accessibilityRole="button"
              accessibilityState={{ selected: d === escolhido }}
              accessibilityLabel={`Dia ${Number(d.slice(8))}${feriado ? ', feriado' : ''}${primeiro ? ', tem compromisso' : ''}`}
            >
              <Txt variant="overline" color={colors.onSurfaceMuted}>
                {LETRAS[weekdayIndex(d)]}
              </Txt>
              <View style={[styles.numero, eHoje && styles.hoje, feriado && styles.feriado, tocado && styles.tocado]}>
                <Txt variant="subheading" color={eHoje ? colors.primary : tocado ? colors.surface : colors.onSurface}>
                  {Number(d.slice(8))}
                </Txt>
              </View>
              <View style={[styles.ponto, primeiro && { backgroundColor: corNaTela(primeiro, colors) }]} />
            </Pressable>
          );
        })}
      </View>

      <View style={styles.linha}>
        <Pressable onPress={aoAbrirMes} style={styles.item} accessibilityRole="button" accessibilityLabel="Abrir a agenda">
          {proximo ? (
            <>
              <View style={[styles.barra, { backgroundColor: corNaTela(proximo, colors) }]} />
              <Txt variant="bodyMedium" numberOfLines={1} style={styles.flex}>
                {proximo.title}
              </Txt>
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                {proximo.time ?? 'Dia todo'}
              </Txt>
            </>
          ) : (
            <Txt variant="callout" color={colors.onSurfaceMuted} style={styles.flex}>
              Nada marcado
            </Txt>
          )}
        </Pressable>
        <Pressable onPress={aoNovo} style={styles.mais} hitSlop={8} accessibilityRole="button" accessibilityLabel="Novo compromisso">
          <Ionicons name="add" size={20} color={colors.onSurface} />
        </Pressable>
        <Pressable onPress={aoAbrirMes} style={styles.seta} hitSlop={8} accessibilityRole="button" accessibilityLabel="Ver o mês">
          <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceMuted} />
        </Pressable>
      </View>
    </Card>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    flex: { flex: 1 },
    dias: { flexDirection: 'row' },
    dia: { flex: 1, alignItems: 'center', gap: 3, minHeight: 48 },
    numero: {
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
      // no Android o canto só arredonda com borda (veja Calendario.tsx)
      borderWidth: 1.5,
      borderColor: 'transparent',
    },
    hoje: { borderColor: colors.primary },
    feriado: { borderColor: colors.primary, borderStyle: 'dashed' },
    tocado: { backgroundColor: colors.onSurface, borderColor: colors.onSurface },
    ponto: { width: 5, height: 5, borderRadius: 3 },
    linha: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.surfaceHigh,
    },
    item: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 36 },
    barra: { width: 3, height: 22, borderRadius: 2 },
    mais: {
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      backgroundColor: colors.surfaceHigh,
      alignItems: 'center',
      justifyContent: 'center',
    },
    seta: { width: 28, height: 34, alignItems: 'center', justifyContent: 'center' },
  });

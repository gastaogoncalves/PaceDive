import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { addDays, fromISODate, toISODate, todayISO, WEEKDAYS_SHORT } from '../lib/date';
import { radius, spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Um calendário de verdade, em grade.
//
// A tela de calendário mostrava só uma lista do que vinha por aí, e escolher
// data era escolher entre "hoje", "amanhã" e "em uma semana" — três atalhos
// que cobrem os casos fáceis e deixam de fora todo o resto. Marcar dentista
// dia 27 era impossível.
//
// Serve aos dois usos com a mesma grade: ver o mês (com marca nos dias que têm
// coisa) e escolher uma data. São o mesmo desenho porque são a mesma pergunta
// — "que dia?" — e duas grades diferentes seriam duas coisas pra aprender.

interface Props {
  /** Dias com alguma coisa marcada, pra ganharem o ponto embaixo. */
  marcados?: string[];
  selecionado?: string | null;
  onSelecionar?: (iso: string) => void;
  /**
   * Quantas semanas mostrar a partir da semana atual. Sem isto, mostra o mês
   * inteiro com navegação — que é o modo de ESCOLHER uma data.
   */
  semanas?: number;
}

const DIAS_NA_SEMANA = 7;

/** O domingo da semana de uma data — é onde toda grade começa. */
function domingoDaSemana(iso: string): string {
  return addDays(iso, -fromISODate(iso).getDay());
}

/** Primeiro dia da grade do mês: o domingo da semana em que o mês começa. */
function inicioDaGradeDoMes(ancora: string): string {
  const d = fromISODate(ancora);
  const primeiro = toISODate(new Date(d.getFullYear(), d.getMonth(), 1));
  return domingoDaSemana(primeiro);
}

function mesmoMes(a: string, b: string): boolean {
  return a.slice(0, 7) === b.slice(0, 7);
}

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

export function Calendario({ marcados = [], selecionado, onSelecionar, semanas }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const hoje = todayISO();

  // Mês em exibição, no modo navegável. Começa no mês da data selecionada pra
  // quem reabre o campo já cair onde estava.
  const [ancora, setAncora] = useState(selecionado ?? hoje);

  const marcadosSet = useMemo(() => new Set(marcados), [marcados]);

  const { inicio, quantas } = useMemo(() => {
    if (semanas) return { inicio: domingoDaSemana(hoje), quantas: semanas };
    return { inicio: inicioDaGradeDoMes(ancora), quantas: 6 };
  }, [semanas, ancora, hoje]);

  const grade = useMemo(
    () =>
      Array.from({ length: quantas }, (_, semana) =>
        Array.from({ length: DIAS_NA_SEMANA }, (_, dia) =>
          addDays(inicio, semana * DIAS_NA_SEMANA + dia),
        ),
      ),
    [inicio, quantas],
  );

  const titulo = semanas
    ? `${MESES[fromISODate(inicio).getMonth()]}`
    : `${MESES[fromISODate(ancora).getMonth()]} de ${fromISODate(ancora).getFullYear()}`;

  return (
    <View>
      <View style={styles.cabecalho}>
        {!semanas && (
          <Pressable
            onPress={() => setAncora(mesDeslocado(ancora, -1))}
            hitSlop={12}
            accessibilityLabel="Mês anterior"
          >
            <Ionicons name="chevron-back" size={20} color={colors.onSurfaceVariant} />
          </Pressable>
        )}
        <Txt variant="subheading" style={styles.titulo}>
          {titulo}
        </Txt>
        {!semanas && (
          <Pressable
            onPress={() => setAncora(mesDeslocado(ancora, 1))}
            hitSlop={12}
            accessibilityLabel="Próximo mês"
          >
            <Ionicons name="chevron-forward" size={20} color={colors.onSurfaceVariant} />
          </Pressable>
        )}
      </View>

      <View style={styles.semana}>
        {WEEKDAYS_SHORT.map((letra, i) => (
          <Txt key={i} variant="caption" color={colors.onSurfaceMuted} style={styles.celula} center>
            {letra}
          </Txt>
        ))}
      </View>

      {grade.map((linha, i) => (
        <View key={i} style={styles.semana}>
          {linha.map((dia) => {
            const ehHoje = dia === hoje;
            const escolhido = dia === selecionado;
            // No modo mês, os dias que sobram das semanas de borda ficam
            // apagados: eles pertencem ao mês vizinho e tocá-los ainda
            // funciona, mas eles não podem competir com o mês em exibição.
            const deFora = !semanas && !mesmoMes(dia, ancora);

            return (
              <Pressable
                key={dia}
                onPress={() => onSelecionar?.(dia)}
                disabled={!onSelecionar}
                accessibilityRole="button"
                accessibilityLabel={`Dia ${Number(dia.slice(8, 10))}`}
                accessibilityState={{ selected: escolhido }}
                style={styles.celula}
              >
                <View
                  style={[
                    styles.dia,
                    ehHoje && !escolhido && styles.diaHoje,
                    escolhido && styles.diaEscolhido,
                  ]}
                >
                  <Txt
                    variant="callout"
                    color={
                      escolhido ? colors.onPrimary
                      : deFora ? colors.onSurfaceMuted
                      : colors.onSurface
                    }
                  >
                    {Number(dia.slice(8, 10))}
                  </Txt>
                </View>

                {/* O ponto diz "tem coisa neste dia". Fica FORA do círculo pra
                    não sumir quando o dia está selecionado. */}
                <View
                  style={[
                    styles.ponto,
                    marcadosSet.has(dia) && { backgroundColor: escolhido ? colors.primary : colors.primaryText },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** 'AAAA-MM-DD' + n meses, preso ao último dia quando o mês novo é mais curto. */
function mesDeslocado(iso: string, n: number): string {
  const d = fromISODate(iso);
  const alvo = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const ultimoDia = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
  alvo.setDate(Math.min(d.getDate(), ultimoDia));
  return toISODate(alvo);
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    cabecalho: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
    },
    titulo: { flex: 1, textTransform: 'capitalize' },
    semana: { flexDirection: 'row' },
    celula: { flex: 1, alignItems: 'center', paddingVertical: 2 },
    dia: {
      width: touch.min - 10,
      height: touch.min - 10,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    diaHoje: { borderWidth: 1.5, borderColor: colors.primary },
    diaEscolhido: { backgroundColor: colors.primary },
    ponto: { width: 5, height: 5, borderRadius: 3, marginTop: 1, backgroundColor: 'transparent' },
  });

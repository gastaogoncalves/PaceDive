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
  /**
   * O que cada dia tem, por cor.
   *
   * Cada dia marcado vira um sublinhado composto pelas cores do que há nele —
   * então um dia com prova e reunião mostra as duas, lado a lado, e dá pra ler
   * o mês sem abrir dia por dia.
   */
  marcados?: Record<string, string[]>;
  /**
   * Dias de feriado: borda pontilhada, sem fundo — laranja no feriado, cinza
   * no ponto facultativo. (Com fundo cinza o dono achou pesado.) Fica no próprio dia, e não no sublinhado,
   * porque feriado não é compromisso: é o dia inteiro que muda.
   */
  feriados?: Record<string, 'feriado' | 'facultativo'>;
  selecionado?: string | null;
  onSelecionar?: (iso: string) => void;
  /**
   * Quantas semanas mostrar a partir da semana atual. Sem isto, mostra o mês
   * inteiro com navegação — que é o modo de ESCOLHER uma data.
   */
  semanas?: number;
  /** Título no lugar do nome do mês (a Agenda: "Próximos dias"). */
  titulo?: string;
}

const DIAS_NA_SEMANA = 7;
const LADO_DO_DIA = touch.min - 10;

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

export function Calendario({ marcados = {}, feriados = {}, selecionado, onSelecionar, semanas, titulo: tituloFixo }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const hoje = todayISO();

  // Mês em exibição, no modo navegável. Começa no mês da data selecionada pra
  // quem reabre o campo já cair onde estava.
  const [ancora, setAncora] = useState(selecionado ?? hoje);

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

  // Maiúscula só na primeira letra, à mão. `textTransform: 'capitalize'`
  // capitaliza TODA palavra, e saía "Setembro De 2026".
  const bruto = semanas
    ? MESES[fromISODate(inicio).getMonth()]
    : `${MESES[fromISODate(ancora).getMonth()]} de ${fromISODate(ancora).getFullYear()}`;
  const titulo = tituloFixo ?? bruto.charAt(0).toUpperCase() + bruto.slice(1);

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
            const feriado = feriados[dia];

            // No modo mês, o que é do mês vizinho não aparece.
            //
            // A grade começa no domingo da semana em que o mês começa, então
            // sobram dias nas pontas. Deixá-los visíveis, mesmo apagados,
            // convida a tocar no dia errado: "30" aparecendo em cima do
            // calendário de outubro é o 30 de SETEMBRO. A célula fica vazia e
            // o mês em exibição é só o mês em exibição.
            if (!semanas && !mesmoMes(dia, ancora)) {
              return <View key={dia} style={styles.celula} />;
            }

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
                    feriado === 'feriado' && styles.diaFeriado,
                    feriado === 'facultativo' && styles.diaFacultativo,
                    // Hoje ganha do feriado: a borda cheia diz "hoje".
                    ehHoje && !escolhido && styles.diaHoje,
                    escolhido && styles.diaEscolhido,
                  ]}
                >
                  <Txt
                    variant="callout"
                    color={escolhido ? colors.onPrimary : colors.onSurface}
                  >
                    {Number(dia.slice(8, 10))}
                  </Txt>
                </View>

                {/* O sublinhado diz o QUE tem no dia, não só que tem algo.
                    
                    Fica fora do círculo pra não sumir quando o dia está
                    selecionado, e é dividido em partes quando há mais de uma
                    cor — no máximo três, porque a quarta faria cada faixa ficar
                    fina demais pra ter cor. */}
                <View style={styles.sublinhado}>
                  {(marcados[dia] ?? []).slice(0, 3).map((cor, j) => (
                    <View key={j} style={[styles.faixa, { backgroundColor: cor }]} />
                  ))}
                </View>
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
    titulo: { flex: 1 },
    semana: { flexDirection: 'row' },
    celula: { flex: 1, alignItems: 'center', paddingVertical: 2 },
    dia: {
      width: LADO_DO_DIA,
      height: LADO_DO_DIA,
      borderRadius: radius.md,
      // Borda em TODOS os dias, transparente nos comuns.
      //
      // No aparelho, o canto arredondado só era respeitado quando o elemento
      // tinha borda: o "hoje" (contorno) saía arredondado e o selecionado
      // (só fundo) saía quadrado, com o mesmo raio declarado nos dois. Dar
      // borda a todos faz o selecionado cair no caminho que desenha certo — e
      // com a mesma largura em todos, nenhum dia muda de tamanho ao ser tocado.
      borderWidth: 1.5,
      borderColor: 'transparent',
      alignItems: 'center',
      justifyContent: 'center',
    },
    diaHoje: { borderColor: colors.primary, borderStyle: 'solid' },
    diaFeriado: { borderColor: colors.primary, borderStyle: 'dashed' },
    diaFacultativo: { borderColor: colors.outline, borderStyle: 'dashed' },
    diaEscolhido: { backgroundColor: colors.primary, borderColor: colors.primary, borderStyle: 'solid' },
    sublinhado: {
      flexDirection: 'row',
      gap: 2,
      height: 3,
      marginTop: 2,
      // Largura fixa pra linha do calendário não mudar de altura nem de
      // alinhamento entre um dia marcado e um vazio.
      width: touch.min - 18,
      justifyContent: 'center',
    },
    faixa: { flex: 1, borderRadius: 2 },
  });

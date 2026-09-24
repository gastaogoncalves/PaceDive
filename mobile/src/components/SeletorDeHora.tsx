import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { Chip } from './Chip';
import { radius, spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// O horário se escolhe tocando, não digitando.
//
// Era um campo de texto esperando "14:00", e dois problemas vinham junto: o
// campo ficava no fim da folha, atrás do teclado — dava pra digitar sem ver o
// que estava sendo digitado — e o formato era livre, então "14h", "2 da tarde"
// e "1400" entravam e não queriam dizer nada pro app.
//
// Sem campo de texto, os dois somem de uma vez: não há teclado pra cobrir nada
// e não há formato pra errar. Os atalhos cobrem o comum; as setas cobrem o
// resto, de 5 em 5 minutos, que é a precisão que um compromisso tem.

const ATALHOS = ['08:00', '12:00', '14:00', '18:00', '20:00'];
const PASSO_MINUTO = 5;

interface Props {
  /** 'HH:MM', ou vazio quando o compromisso não tem hora marcada. */
  valor: string;
  onMudar: (valor: string) => void;
}

function partes(valor: string): { h: number; m: number } {
  const [h, m] = valor.split(':').map(Number);
  return { h: Number.isFinite(h) ? h : 8, m: Number.isFinite(m) ? m : 0 };
}

const formatar = (h: number, m: number) =>
  `${String((h + 24) % 24).padStart(2, '0')}:${String((m + 60) % 60).padStart(2, '0')}`;

export function SeletorDeHora({ valor, onMudar }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const temHora = valor !== '';
  const { h, m } = partes(valor);

  const mover = (horas: number, minutos: number) => {
    // Somar minuto vira hora, e virar a hora no 23 volta pro 0: o relógio é
    // circular, e travar nas pontas obrigaria a descer 23 vezes pra ir das
    // 23h pra meia-noite.
    const total = (h * 60 + m + horas * 60 + minutos + 24 * 60) % (24 * 60);
    onMudar(formatar(Math.floor(total / 60), total % 60));
  };

  return (
    <View style={styles.wrap}>
      <Txt variant="caption" color={colors.onSurfaceVariant}>
        Horário
      </Txt>

      <View style={styles.chips}>
        <Chip label="Sem horário" selected={!temHora} onPress={() => onMudar('')} />
        {ATALHOS.map((t) => (
          <Chip key={t} label={t} selected={valor === t} onPress={() => onMudar(t)} />
        ))}
      </View>

      {temHora && (
        <View style={styles.relogio}>
          <Passo rotulo="Hora" onMenos={() => mover(-1, 0)} onMais={() => mover(1, 0)} styles={styles} colors={colors} />
          <Txt variant="numericLarge">{formatar(h, m)}</Txt>
          <Passo
            rotulo="Minuto"
            onMenos={() => mover(0, -PASSO_MINUTO)}
            onMais={() => mover(0, PASSO_MINUTO)}
            styles={styles}
            colors={colors}
          />
        </View>
      )}
    </View>
  );
}

function Passo({
  rotulo,
  onMenos,
  onMais,
  styles,
  colors,
}: {
  rotulo: string;
  onMenos: () => void;
  onMais: () => void;
  styles: ReturnType<typeof criarEstilos>;
  colors: Paleta;
}) {
  return (
    <View style={styles.passo}>
      <Pressable
        onPress={onMenos}
        style={styles.botao}
        accessibilityRole="button"
        accessibilityLabel={`Diminuir ${rotulo.toLowerCase()}`}
      >
        <Ionicons name="remove" size={18} color={colors.onSurface} />
      </Pressable>
      <Txt variant="caption" color={colors.onSurfaceMuted}>
        {rotulo}
      </Txt>
      <Pressable
        onPress={onMais}
        style={styles.botao}
        accessibilityRole="button"
        accessibilityLabel={`Aumentar ${rotulo.toLowerCase()}`}
      >
        <Ionicons name="add" size={18} color={colors.onSurface} />
      </Pressable>
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    wrap: { gap: spacing.sm },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    relogio: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.sm,
    },
    passo: { alignItems: 'center', gap: 2 },
    botao: {
      width: touch.min,
      height: touch.min - 8,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceHigh,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

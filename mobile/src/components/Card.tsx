import React, { PropsWithChildren } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

interface Props {
  style?: ViewStyle;
  /** 'high' pro card que fica sobre outro card (ex.: linha destacada dentro de uma lista). */
  level?: 'low' | 'default' | 'high';
  padded?: boolean;
}

// Hierarquia por elevação tonal (Material 3) em vez de borda — a borda antiga
// tinha 1.16:1 contra o próprio card, ou seja, era invisível na prática.
//
// No tema CLARO entra também uma sombra, e ela não é enfeite: a página é
// off-white e o cartão é branco, então a diferença de tom entre os dois é de
// propósito pequena (é o que dá a limpeza que as referências têm). Só que
// diferença pequena sem sombra é cartão que some. No ESCURO a sombra não
// aparece — sombra preta sobre fundo preto não existe —, e lá quem separa é o
// tom mesmo, que tem folga de sobra.
export function Card({
  children,
  style,
  level = 'default',
  padded = true,
}: PropsWithChildren<Props>) {
  const colors = useCores();
  const bg =
    level === 'low'
      ? colors.surfaceLow
      : level === 'high'
        ? colors.surfaceHigh
        : colors.surfaceContainer;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: bg },
        colors.esquema === 'light' && styles.sombra,
        padded && styles.padded,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, overflow: 'hidden' },
  sombra: {
    // Baixa e difusa: a sombra tem que dizer "isto está um degrau acima", não
    // desenhar uma caixa. Android usa `elevation`, iOS os quatro de baixo.
    elevation: 2,
    shadowColor: '#0B1020',
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
  },
  padded: { padding: spacing.lg },
});

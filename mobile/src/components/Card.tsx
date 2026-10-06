import React, { PropsWithChildren } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { SOMBRA_CARTAO } from '../theme/sombra';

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
  // Baixa e difusa: diz "isto está um degrau acima", sem desenhar uma caixa
  // (theme/sombra.ts: sem o contorno cinza que a `elevation` fazia no canto).
  sombra: SOMBRA_CARTAO,
  padded: { padding: spacing.lg },
});

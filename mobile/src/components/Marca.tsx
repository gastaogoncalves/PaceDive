import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { radius, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Marca do app, desenhada com Views — sem ícone de biblioteca.
//
// As estrelinhas ✨ que estavam aqui viraram clichê visual de produto de IA.
// Isto é um app de rotina, então a marca é honesta ao que ele faz: três linhas
// de uma lista, a primeira já concluída. Lê como checklist, não como "gerado
// por IA", e não depende de fonte de ícone nenhuma.
export function Marca({ size = 64 }: { size?: number }) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const u = size / 64; // tudo proporcional ao tamanho pedido

  return (
    <View
      style={[
        styles.tile,
        { width: size, height: size, borderRadius: 20 * u, padding: 14 * u, gap: 7 * u },
      ]}
      accessibilityRole="image"
      accessibilityLabel="Rotina"
    >
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.linha, { gap: 6 * u }]}>
          <View
            style={[
              styles.marcador,
              {
                width: 8 * u,
                height: 8 * u,
                borderRadius: 3 * u,
                backgroundColor: i === 0 ? colors.onPrimary : 'transparent',
                borderWidth: i === 0 ? 0 : 1.6 * u,
              },
            ]}
          />
          <View
            style={{
              height: 6 * u,
              borderRadius: 3 * u,
              backgroundColor: colors.onPrimary,
              // a primeira linha é mais curta: dá ritmo e sugere "feito"
              flex: i === 0 ? 0.62 : i === 1 ? 1 : 0.8,
              opacity: i === 0 ? 0.55 : 1,
            }}
          />
        </View>
      ))}
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  tile: { backgroundColor: colors.primary, justifyContent: 'center' },
  linha: { flexDirection: 'row', alignItems: 'center' },
  marcador: { borderColor: colors.onPrimary },
});

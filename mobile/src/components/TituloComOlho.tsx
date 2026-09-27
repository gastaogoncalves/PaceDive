import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { spacing, useCores, useTema } from '../theme';

/**
 * O título das telas do Financeiro com o olho de "ocultar valores" do lado.
 *
 * Fica no CABEÇALHO, e não num card: ele esconde o Financeiro inteiro (e todo
 * valor do app), então tem que estar à vista em qualquer tela dele — ao lado
 * da seta de voltar e do nome, como pediu o dono.
 */
export function TituloComOlho({ titulo }: { titulo: string }) {
  const colors = useCores();
  const { valoresOcultos, alternarValores } = useTema();
  return (
    <View style={styles.linha}>
      <Txt variant="title" color={colors.primary} numberOfLines={1} style={styles.encolhe}>
        {titulo}
      </Txt>
      <Pressable
        onPress={alternarValores}
        hitSlop={14}
        accessibilityRole="switch"
        accessibilityState={{ checked: valoresOcultos }}
        accessibilityLabel={valoresOcultos ? 'Mostrar valores' : 'Ocultar valores'}
        style={styles.olho}
      >
        <Ionicons
          name={valoresOcultos ? 'eye-off' : 'eye'}
          size={22}
          color={colors.onSurfaceVariant}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  encolhe: { flexShrink: 1 },
  olho: { padding: 4 },
});

import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card, Screen, SectionLabel, Txt } from '../components';
import { spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import type { FinanceiroStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<FinanceiroStackParamList, 'Mercado'>;

// As duas pontas de uma compra de mercado, no mesmo lugar.
//
// Antes moravam na aba "Mais", longe do dinheiro, e o leitor de cupom ainda
// aparecia solto no Financeiro como "gasto pelo QR code" — o mesmo recurso com
// dois nomes em duas telas. Aqui é uma coisa só: o que você vai comprar e o
// que você comprou.
const OPCOES: {
  route: 'Compras' | 'LeitorNota';
  label: string;
  sub: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    route: 'Compras',
    label: 'Lista de compras',
    sub: 'O que falta comprar',
    icon: 'basket-outline',
  },
  {
    route: 'LeitorNota',
    label: 'Ler cupom fiscal',
    sub: 'Escaneia o QR e lança o gasto com os itens',
    icon: 'qr-code-outline',
  },
];

export function MercadoScreen({ navigation }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);

  return (
    <Screen>
      <SectionLabel>Mercado</SectionLabel>
      <Card>
        {OPCOES.map((item, i) => (
          <Pressable
            key={item.route}
            onPress={() => navigation.navigate(item.route)}
            style={({ pressed }) => [styles.linha, i > 0 && styles.comTraco, pressed && styles.tocada]}
            accessibilityRole="button"
            accessibilityLabel={item.label}
          >
            <Ionicons name={item.icon} size={22} color={colors.onSurfaceVariant} style={styles.icone} />
            <View style={styles.textos}>
              <Txt variant="bodyMedium">{item.label}</Txt>
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                {item.sub}
              </Txt>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceMuted} />
          </Pressable>
        ))}
      </Card>

      <Txt variant="caption" color={colors.onSurfaceMuted}>
        O cupom lido vira um gasto com a data e o valor da nota, e os itens
        alimentam a comparação de preços.
      </Txt>
    </Screen>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    linha: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: touch.min,
      paddingVertical: spacing.md,
    },
    comTraco: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.outlineVariant,
    },
    tocada: { opacity: 0.6 },
    icone: { width: 26, textAlign: 'center' },
    textos: { flex: 1 },
  });

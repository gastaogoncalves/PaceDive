import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import { Card, Screen, SectionLabel, Txt } from '../components';
import { spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import type { FinanceiroStackParamList } from '../navigation/types';


// Subaba Compras do Financeiro: as duas pontas de uma compra de mercado (o
// que falta comprar e o cupom do que foi comprado) e o que você quer comprar.
const OPCOES: {
  route: 'Compras' | 'LeitorNota' | 'ComprasFeitas' | 'Wishlist' | 'SemCategoria';
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[][] = [
  [
    { route: 'Compras', label: 'Lista de compras', icon: 'basket-outline' },
    { route: 'LeitorNota', label: 'Ler cupom fiscal', icon: 'qr-code-outline' },
    { route: 'ComprasFeitas', label: 'Compras feitas', icon: 'receipt-outline' },
  ],
  [{ route: 'Wishlist', label: 'Wishlist', icon: 'bookmark-outline' }],
  [{ route: 'SemCategoria', label: 'Sem categoria', icon: 'pricetags-outline' }],
];
const TITULOS = ['Mercado', 'Desejos', 'Organizar'];

export function MercadoScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<FinanceiroStackParamList>>();
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);

  return (
    <Screen>
      {OPCOES.map((grupo, g) => (
        <React.Fragment key={TITULOS[g]}>
          <SectionLabel>{TITULOS[g]}</SectionLabel>
          <Card>
            {grupo.map((item, i) => (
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
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceMuted} />
              </Pressable>
            ))}
          </Card>
        </React.Fragment>
      ))}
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

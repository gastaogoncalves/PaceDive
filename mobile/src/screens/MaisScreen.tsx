import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card, Screen, Txt } from '../components';
import { spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import type { MaisStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<MaisStackParamList, 'MaisHome'>;

// Sem cor por linha, de propósito.
//
// Cada item tinha um quadrado colorido próprio — verde, azul, rosa, roxo — e
// nenhuma dessas cores significava coisa alguma: eram cinco cores pra cinco
// itens porque havia cinco itens. Arco-íris decorativo é o que faz uma tela
// parecer template, e no resto do app a cor É informação (categoria de tarefa,
// entrou x saiu no gráfico). Gastar cor aqui enfraquece ela lá.
//
// Ficam os ícones traçados, num tom só. O que distingue os itens é o que
// sempre distinguiu: o nome e a descrição.
const ITENS: {
  route: keyof MaisStackParamList;
  label: string;
  sub: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { route: 'Compras', label: 'Lista de compras', sub: 'O que falta comprar', icon: 'basket-outline' },
  // qr-code em vez de scan: é literalmente o que você aponta a câmera pra ler
  { route: 'LeitorNota', label: 'Ler nota fiscal', sub: 'Escanear o QR do cupom', icon: 'qr-code-outline' },
  // bookmark em vez de presente: wishlist é o que você quer comprar, não o que
  // vai ganhar de alguém
  { route: 'Wishlist', label: 'Wishlist', sub: 'O que quero comprar', icon: 'bookmark-outline' },
  { route: 'Calendario', label: 'Calendário', sub: 'Compromissos e prazos', icon: 'calendar-outline' },
  { route: 'Notas', label: 'Notas', sub: 'Anotações e resumos', icon: 'document-text-outline' },
];

export function MaisScreen({ navigation }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  return (
    <Screen>
      <Card padded={false}>
        {ITENS.map((item, i) => (
          <View key={item.route}>
            {i > 0 && <View style={styles.divider} />}
            <Pressable
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceHigh }]}
              onPress={() => navigation.navigate(item.route as never)}
              accessibilityRole="button"
              accessibilityLabel={item.label}
            >
              <Ionicons name={item.icon} size={22} color={colors.onSurfaceVariant} style={styles.icone} />
              <View style={styles.texts}>
                <Txt variant="bodyMedium">{item.label}</Txt>
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  {item.sub}
                </Txt>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceMuted} />
            </Pressable>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    minHeight: touch.min + 12,
  },
  // Largura fixa alinha todos os ícones numa coluna, mesmo com desenhos de
  // larguras diferentes — sem isso o texto dança de linha pra linha.
  icone: { width: 26, textAlign: 'center' },
  texts: { flex: 1, gap: 2 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant, marginLeft: 58 },
});

import React, { createContext, PropsWithChildren, useContext, useMemo } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

interface Props {
  style?: ViewStyle;
  /** Sem scroll — pra telas que já usam FlatList por dentro. */
  scroll?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
}

/**
 * Dentro de outra tela (a Agenda mostra Tarefas e Notas embaixo do
 * calendário): a tela de dentro não abre outra rolagem — vira um bloco que
 * rola junto com a de fora.
 */
export const TelaEmbutida = createContext(false);

// O inset de cima já vem do header do navigator e o de baixo do tab bar;
// aplicar SafeAreaView em todos os edges (como estava antes) dobrava o padding.
export function Screen({
  children,
  style,
  scroll = true,
  onRefresh,
  refreshing = false,
}: PropsWithChildren<Props>) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const embutida = useContext(TelaEmbutida);
  if (embutida) return <View style={[styles.embutida, style]}>{children}</View>;
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[styles.content, style]}
      showsVerticalScrollIndicator={false}
      // sem isso, o primeiro toque num botão com o teclado aberto só fecha o teclado
      keyboardShouldPersistTaps="handled"
      // No site, focar um campo rola a página até ele — e "fechar ao
      // arrastar" tirava o foco do campo na mesma hora (Simular rota).
      keyboardDismissMode={Platform.OS === 'web' ? 'none' : 'on-drag'}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surfaceContainer}
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, style]}>{children}</View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {body}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1 },
  embutida: { gap: spacing.md },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl * 2, gap: spacing.md },
});

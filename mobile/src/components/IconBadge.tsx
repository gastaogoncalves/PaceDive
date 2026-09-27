import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radius, useCores } from '../theme';

interface Props {
  icon: keyof typeof Ionicons.glyphMap;
  /**
   * Cor de identidade — SÓ quando ela diz algo (entrada verde, gasto
   * vermelho, a categoria de um item). Sem cor, o ícone é neutro: cinza sobre
   * cinza claro. Diretriz do dono: cor com significado, nunca pra enfeitar.
   */
  color?: string;
  size?: number;
}

/**
 * Ícone dentro de um quadrado colorido.
 *
 * A cor do ícone vem da PALETA ATIVA, não de uma constante.
 *
 * As duas paletas resolvem o contraste de formas opostas: no tema escuro as
 * cores de identidade são claras (#7C93F0) e o ícone vai de tinta escura; no
 * tema claro elas são saturadas e escuras (#3B57C4) e o ícone vai de branco.
 * Importando o valor fixo, o tema claro herdava a tinta escura do outro tema —
 * ícone preto sobre fundo escuro, exatamente o que dava pra ver na Sessão do
 * Perfil.
 *
 * Branco sobre as cores do tema ESCURO daria 2,0–2,9:1, abaixo do mínimo de
 * 3:1 pra elemento não-textual. Por isso o valor não é "branco sempre": ele é
 * o oposto da luminosidade da cor de fundo, e quem sabe disso é a paleta.
 */
export function IconBadge({ icon, color, size = 40 }: Props) {
  const colors = useCores();
  const neutro = color === undefined;

  return (
    <View
      style={[
        styles.badge,
        { width: size, height: size, borderRadius: size * 0.32, backgroundColor: neutro ? colors.surfaceHigh : color },
      ]}
    >
      <Ionicons name={icon} size={size * 0.5} color={neutro ? colors.onSurfaceVariant : colors.onIdentity} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center' },
});

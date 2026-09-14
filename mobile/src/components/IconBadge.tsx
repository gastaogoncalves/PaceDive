import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { onIdentity, radius } from '../theme';

interface Props {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  size?: number;
}

// O ícone usa ink escuro, não branco: branco sobre essas cores dava 2.0–2.9:1
// e o mínimo pra elemento não-textual é 3:1. Com o ink escuro fica 6.3–8.9:1.
export function IconBadge({ icon, color, size = 40 }: Props) {
  return (
    <View
      style={[
        styles.badge,
        { width: size, height: size, borderRadius: size * 0.32, backgroundColor: color },
      ]}
    >
      <Ionicons name={icon} size={size * 0.5} color={onIdentity} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center' },
});

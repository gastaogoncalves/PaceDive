import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import { useFocusEffect } from '@react-navigation/native';
import { Txt } from './Txt';
import { getSettings } from '../data/api';
import { colors, radius } from '../theme';

interface Props {
  size?: number;
}

// Avatar que abre o Perfil, presente no cabeçalho de TODAS as telas.
//
// Antes o Perfil era um item escondido dentro de "Mais". Sendo o atalho pra
// foto, tema e sessão, ele precisa estar sempre a um toque.
//
// Relê as settings ao focar a tela: trocar a foto no Perfil tem que refletir
// aqui na hora de voltar, sem reabrir o app.
export function AvatarPerfil({ size = 34 }: Props) {
  const navigation = useNavigation<never>();
  const [uri, setUri] = useState<string | null>(null);
  const [nome, setNome] = useState('');

  useFocusEffect(
    useCallback(() => {
      let vivo = true;
      getSettings()
        .then((s) => {
          if (!vivo) return;
          setUri(s.avatarUri);
          setNome(s.displayName);
        })
        .catch(() => {});
      return () => {
        vivo = false;
      };
    }, []),
  );

  const iniciais = (nome || 'V')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <Pressable
      onPress={() => (navigation as never as { navigate: (n: string, p?: unknown) => void })
        .navigate('Mais', { screen: 'Perfil' })}
      accessibilityRole="button"
      accessibilityLabel="Abrir perfil"
      hitSlop={10}
      style={({ pressed }) => [pressed && { opacity: 0.7 }]}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}
          contentFit="cover"
          cachePolicy="memory-disk"
        />
      ) : (
        <Txt
          variant="caption"
          color={colors.onPrimary}
          style={[styles.iniciais, { width: size, height: size, borderRadius: size / 2, lineHeight: size }]}
        >
          {iniciais}
        </Txt>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  avatar: { borderWidth: 1.5, borderColor: colors.primary },
  iniciais: {
    backgroundColor: colors.primary,
    textAlign: 'center',
    overflow: 'hidden',
    borderRadius: radius.pill,
  },
});

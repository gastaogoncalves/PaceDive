import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import { Txt } from './Txt';
import { radius, useCores, useTema } from '../theme';
import type { Paleta } from '../theme/paletas';
import { useFotoDePerfil } from '../data/useFoto';
import { useNovidades } from '../data/novidades';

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
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const navigation = useNavigation<never>();
  // Vem do contexto, não de um fetch por cabeçalho: era por isso que a foto
  // aparecia numa tela e não em outra — cada avatar buscava por conta própria.
  const { settings } = useTema();
  // O que está gravado é um MARCADOR, não um caminho de imagem. Quem resolve
  // pro arquivo em cache (baixando do servidor quando falta) é o gancho.
  const uri = useFotoDePerfil(settings.avatarUri);
  const nome = settings.displayName;
  // Pedido de amizade ou mensagem nova: bolinha laranja na foto.
  const { total } = useNovidades();

  const iniciais = (nome || 'V')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <Pressable
      // Vai pro Perfil na RAIZ, não pra dentro de uma aba: aberto por dentro
      // da aba Mais, ele deixava a aba estacionada nele e o menu sumia.
      onPress={() => (navigation as never as { navigate: (n: string) => void }).navigate('Perfil')}
      accessibilityRole="button"
      accessibilityLabel={total > 0 ? 'Abrir perfil — novidades nos amigos' : 'Abrir perfil'}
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
      {total > 0 && <View style={styles.bolinha} />}
    </Pressable>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  avatar: { borderWidth: 1.5, borderColor: colors.primary },
  // O anel da cor do fundo separa a bolinha da borda laranja da foto.
  bolinha: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 12,
    height: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  iniciais: {
    backgroundColor: colors.primary,
    textAlign: 'center',
    overflow: 'hidden',
    borderRadius: radius.pill,
  },
});

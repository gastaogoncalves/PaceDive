import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import Svg, { Circle } from 'react-native-svg';
import { guardarFoto, apagarFoto } from '../data/avatar';
import { useFotoDePerfil } from '../data/useFoto';
import { reduzirFoto } from '../lib/reduzirFoto';
import { Txt } from './Txt';
import { Card } from './Card';
import type { Settings } from '../data/types';
import { radius, spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { Alerta as Alert } from './Dialogo';

export interface Destaque {
  valor: string;
  rotulo: string;
  icone: keyof typeof Ionicons.glyphMap;
}

interface Props {
  settings: Settings;
  onMudar: (patch: Partial<Settings>) => void;
  /** Tocar no nome abre a edição dele. */
  onTocarNome: () => void;
  /** "Mogi das Cruzes, SP" — some quando não há local. */
  local?: string | null;
  /** Treinos desta semana e a meta (dias do hábito de academia). */
  semana: { feitos: number; meta: number | null };
  /** Os três números embaixo do nome. */
  destaques: Destaque[];
}

const AVATAR = 92;
const ANEL = 112;
const TRACO = 5;

// O topo do Perfil.
//
// A foto fica dentro de um ANEL que enche com os treinos da semana — a mesma
// ideia dos anéis de atividade: o perfil diz como você está indo, não só
// quem você é. Referência de tom: Nike Run Club (competir consigo mesmo), sem
// copiar a tela de ninguém.
export function PersonalizarPerfil({ settings, onMudar, onTocarNome, local, semana, destaques }: Props) {
  const colors = useCores();
  const foto = useFotoDePerfil(settings.avatarUri);
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [escolhendo, setEscolhendo] = useState(false);

  const iniciais = (settings.displayName || 'Você')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  const r = (ANEL - TRACO) / 2;
  const perimetro = 2 * Math.PI * r;
  const fracao = semana.meta ? Math.min(1, semana.feitos / semana.meta) : 0;

  async function escolherFoto() {
    setEscolhendo(true);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Galeria bloqueada',
          Platform.OS === 'web'
            ? 'Libere o acesso às fotos nas configurações do navegador.'
            : 'Libere o acesso às fotos nas configurações do Android.',
        );
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        // Qualidade baixa de propósito: é uma miniatura, e o que vai pro
        // servidor é o arquivo inteiro.
        quality: 0.4,
        base64: true,
      });
      if (res.canceled || !res.assets[0]) return;
      const base64 = await reduzirFoto(res.assets[0]);
      if (!base64) return;

      await guardarFoto(base64);
      // Avisa a tela: o marcador muda e o gancho relê o cache, que acabou de
      // ser reescrito com a foto nova.
      onMudar({ avatarUri: `servidor:${Date.now()}` });
    } catch (e) {
      Alert.alert('Não consegui abrir a galeria', e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setEscolhendo(false);
    }
  }

  function opcoesDaFoto() {
    if (!settings.avatarUri) {
      escolherFoto();
      return;
    }
    Alert.alert('Foto de perfil', undefined, [
      { text: 'Trocar foto', onPress: escolherFoto },
      {
        text: 'Remover foto',
        style: 'destructive',
        onPress: async () => {
          await apagarFoto();
          onMudar({ avatarUri: null });
        },
      },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }

  return (
    <Card>
      <View style={styles.centro}>
        <Pressable
          onPress={opcoesDaFoto}
          accessibilityRole="button"
          accessibilityLabel="Trocar foto de perfil"
          style={styles.anel}
        >
          <Svg width={ANEL} height={ANEL} style={StyleSheet.absoluteFill}>
            <Circle cx={ANEL / 2} cy={ANEL / 2} r={r} stroke={colors.surfaceHigh} strokeWidth={TRACO} fill="none" />
            {fracao > 0 && (
              <Circle
                cx={ANEL / 2}
                cy={ANEL / 2}
                r={r}
                stroke={colors.primary}
                strokeWidth={TRACO}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${perimetro * fracao} ${perimetro}`}
                // Começa no topo, como um relógio.
                transform={`rotate(-90 ${ANEL / 2} ${ANEL / 2})`}
              />
            )}
          </Svg>
          {foto ? (
            <Image source={{ uri: foto }} style={styles.avatar} contentFit="cover" />
          ) : (
            <View style={[styles.avatar, styles.avatarVazio]}>
              <Txt variant="display" color={colors.onPrimary}>
                {iniciais}
              </Txt>
            </View>
          )}
          <View style={styles.camera}>
            <Ionicons name={escolhendo ? 'hourglass-outline' : 'camera'} size={14} color={colors.onPrimary} />
          </View>
        </Pressable>

        <Pressable
          onPress={onTocarNome}
          accessibilityRole="button"
          accessibilityLabel="Trocar o nome"
          style={styles.linhaNome}
        >
          <Txt variant="title" numberOfLines={1} style={styles.encolhe}>
            {settings.displayName || 'Você'}
          </Txt>
          {/* Lápis de traço grosso (MaterialCommunityIcons): o `pencil` do
              Ionicons é fino demais e o dono achou feio. */}
          <MaterialCommunityIcons name="pencil" size={20} color={colors.onSurfaceVariant} />
        </Pressable>

        {local ? (
          <View style={styles.linhaLocal}>
            <Ionicons name="location-outline" size={14} color={colors.onSurfaceMuted} />
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              {local}
            </Txt>
          </View>
        ) : null}

        <Txt variant="caption" color={colors.primaryText} style={styles.legendaAnel}>
          {semana.meta
            ? semana.feitos >= semana.meta
              ? 'Meta da semana batida'
              : `${semana.feitos} de ${semana.meta} treinos nesta semana`
            : `${semana.feitos} ${semana.feitos === 1 ? 'treino' : 'treinos'} nesta semana`}
        </Txt>
      </View>

      <View style={styles.divisor} />

      <View style={styles.destaques}>
        {destaques.map((d, i) => (
          <View key={d.rotulo} style={[styles.destaque, i > 0 && styles.separado]}>
            <Ionicons name={d.icone} size={16} color={colors.onSurfaceMuted} />
            <Txt variant="numericLarge">{d.valor}</Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted} center>
              {d.rotulo}
            </Txt>
          </View>
        ))}
      </View>
    </Card>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    centro: { alignItems: 'center', gap: spacing.xs },
    anel: { width: ANEL, height: ANEL, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
    avatar: { width: AVATAR, height: AVATAR, borderRadius: radius.pill },
    avatarVazio: { backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
    camera: {
      position: 'absolute',
      right: 6,
      bottom: 6,
      width: 28,
      height: 28,
      borderRadius: radius.pill,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: colors.surfaceContainer,
    },
    linhaNome: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: touch.min,
      maxWidth: '90%',
    },
    encolhe: { flexShrink: 1 },
    linhaLocal: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: -spacing.sm },
    legendaAnel: { marginTop: spacing.xs },
    divisor: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.outlineVariant,
      marginVertical: spacing.lg,
    },
    destaques: { flexDirection: 'row' },
    destaque: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: spacing.xs },
    separado: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.outlineVariant },
  });

import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Txt } from './Txt';
import { Card } from './Card';
import { SectionLabel } from './SectionLabel';
import { CORES_PERFIL, TEMAS, TEMA_LABEL, type Settings, type Tema } from '../data/types';
import { radius, spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { Alerta as Alert } from './Dialogo';

interface Props {
  settings: Settings;
  onMudar: (patch: Partial<Settings>) => void;
}

// Foto, cor do nome e tema. A foto é só a URI local da galeria: guardar a
// imagem inteira no banco custaria megabytes por perfil sem ganho nenhum
// num app de uso pessoal.
export function PersonalizarPerfil({ settings, onMudar }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [escolhendo, setEscolhendo] = useState(false);
  const corNome = settings.accentColor ?? colors.onSurface;

  const iniciais = (settings.displayName || 'Você')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  async function escolherFoto() {
    setEscolhendo(true);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Galeria bloqueada', 'Libere o acesso às fotos nas configurações do Android.');
        return;
      }
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!r.canceled && r.assets[0]) onMudar({ avatarUri: r.assets[0].uri });
    } catch (e) {
      Alert.alert('Não consegui abrir a galeria', e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setEscolhendo(false);
    }
  }

  return (
    <>
      <Card>
        <View style={styles.topo}>
          <Pressable
            onPress={escolherFoto}
            accessibilityRole="button"
            accessibilityLabel="Trocar foto de perfil"
            style={styles.avatarBotao}
          >
            {settings.avatarUri ? (
              <Image source={{ uri: settings.avatarUri }} style={styles.avatar} contentFit="cover" />
            ) : (
              <View style={[styles.avatar, styles.avatarVazio]}>
                <Txt variant="title" color={colors.onPrimary}>
                  {iniciais}
                </Txt>
              </View>
            )}
            <View style={styles.camera}>
              <Ionicons
                name={escolhendo ? 'hourglass-outline' : 'camera'}
                size={14}
                color={colors.onPrimary}
              />
            </View>
          </Pressable>

          <View style={styles.flex}>
            <Txt variant="heading" color={corNome} numberOfLines={1}>
              {settings.displayName || 'Você'}
            </Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              Toque na foto pra trocar
            </Txt>
          </View>
        </View>

        {settings.avatarUri && (
          <Pressable
            onPress={() => onMudar({ avatarUri: null })}
            hitSlop={8}
            accessibilityRole="button"
            style={{ marginTop: spacing.md }}
          >
            <Txt variant="caption" color={colors.danger}>
              Remover foto
            </Txt>
          </Pressable>
        )}
      </Card>

      <SectionLabel>Cor do nome</SectionLabel>
      <Card>
        <View style={styles.cores}>
          {CORES_PERFIL.map((c) => (
            <Pressable
              key={c}
              onPress={() => onMudar({ accentColor: c })}
              accessibilityRole="button"
              accessibilityState={{ selected: corNome === c }}
              accessibilityLabel={`Cor ${c}`}
              style={[styles.cor, { backgroundColor: c }, corNome === c && styles.corAtiva]}
            >
              {corNome === c && <Ionicons name="checkmark" size={16} color={colors.onPrimary} />}
            </Pressable>
          ))}
        </View>
      </Card>

      <SectionLabel>Tema</SectionLabel>
      <Card>
        <View style={styles.temas}>
          {TEMAS.map((t) => {
            const ativo = settings.theme === t;
            return (
              <Pressable
                key={t}
                onPress={() => onMudar({ theme: t })}
                accessibilityRole="button"
                accessibilityState={{ selected: ativo }}
                style={[styles.tema, ativo && styles.temaAtivo]}
              >
                <Ionicons
                  name={t === 'escuro' ? 'moon' : t === 'claro' ? 'sunny' : 'phone-portrait-outline'}
                  size={18}
                  color={ativo ? colors.onPrimaryContainer : colors.onSurfaceVariant}
                />
                <Txt
                  variant="caption"
                  color={ativo ? colors.onPrimaryContainer : colors.onSurfaceVariant}
                >
                  {TEMA_LABEL[t]}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      </Card>
    </>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  flex: { flex: 1 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  avatarBotao: { width: 68, height: 68 },
  avatar: { width: 68, height: 68, borderRadius: radius.pill },
  avatarVazio: { backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  camera: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surfaceContainer,
  },
  cores: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  cor: {
    width: touch.dense - 6,
    height: touch.dense - 6,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  corAtiva: { borderWidth: 3, borderColor: colors.onSurface },
  temas: { flexDirection: 'row', gap: spacing.sm },
  tema: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceHigh,
  },
  temaAtivo: { backgroundColor: colors.primaryContainer },
});

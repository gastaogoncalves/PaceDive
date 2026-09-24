import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { Txt } from './Txt';
import { Card } from './Card';
import { SectionLabel } from './SectionLabel';
import { TEMAS, TEMA_LABEL, type Settings, type Tema } from '../data/types';
import { radius, spacing, touch, useCores, useTema } from '../theme';
import type { Paleta } from '../theme/paletas';
import { Alerta as Alert } from './Dialogo';

interface Props {
  settings: Settings;
  onMudar: (patch: Partial<Settings>) => void;
}

// Foto, cor do nome e tema. A foto é só a URI local da galeria: guardar a
// imagem inteira no banco custaria megabytes por perfil sem ganho nenhum
// num app de uso pessoal.
/**
 * Copia a foto escolhida pra uma pasta que é nossa.
 *
 * O seletor de imagem devolve um arquivo no CACHE do app, e cache no Android é
 * exatamente o que o sistema apaga quando o armazenamento aperta. O caminho
 * continuava salvo no banco, apontando pra um arquivo que já não existia — por
 * isso a foto ia embora sozinha depois de uns dias.
 *
 * O nome leva a hora: `expo-image` guarda o que já baixou por URI, e reusar o
 * mesmo nome faria a foto nova aparecer como a antiga.
 */
async function guardar(origem: string): Promise<string> {
  try {
    const destino = new File(Paths.document, `avatar-${Date.now()}.jpg`);
    new File(origem).copy(destino);

    // Uma foto por vez: as anteriores viram lixo ocupando espaço.
    for (const item of new Directory(Paths.document).list()) {
      if (item instanceof File && item.name.startsWith('avatar-') && item.uri !== destino.uri) {
        try {
          item.delete();
        } catch {
          // arquivo travado por outro processo não impede trocar a foto
        }
      }
    }

    return destino.uri;
  } catch {
    // Não deu pra copiar: fica com o arquivo do cache, que é o comportamento
    // de antes. Some depois, mas é melhor que não trocar a foto agora.
    return origem;
  }
}

export function PersonalizarPerfil({ settings, onMudar }: Props) {
  const colors = useCores();
  const { trocarTema, settings: doTema } = useTema();
  const temaAtivo = doTema.theme;
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [escolhendo, setEscolhendo] = useState(false);
  // A cor do app é decidida no código (`theme/marca.ts`), não pelo usuário.
  //
  // Havia aqui uma paleta de seis cores pro nome. Cor escolhida a dedo numa
  // lista curta não combina com o resto da tela por acaso, e manter o app
  // legível com qualquer combinação é trabalho sem retorno num app de uma
  // pessoa só — que, além disso, pediu o contrário.
  const corNome = colors.onSurface;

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
      if (!r.canceled && r.assets[0]) onMudar({ avatarUri: await guardar(r.assets[0].uri) });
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

      <SectionLabel>Tema</SectionLabel>
      <Card>
        <View style={styles.temas}>
          {TEMAS.map((t) => {
            // O tema ativo vem do CONTEXTO, não da cópia das settings que esta
            // tela recebeu: a troca é adiada até a animação cobrir a tela, e
            // ler da cópia deixaria o botão aceso antes da hora.
            const ativo = temaAtivo === t;
            return (
              <Pressable
                key={t}
                onPress={(e) =>
                  // A onda nasce exatamente onde o dedo tocou.
                  trocarTema(t, { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })
                }
                accessibilityRole="button"
                accessibilityState={{ selected: ativo }}
                style={[styles.tema, ativo && styles.temaAtivo]}
              >
                <Ionicons
                  name={t === 'escuro' ? 'moon' : t === 'claro' ? 'sunny' : 'phone-portrait-outline'}
                  size={18}
                  color={ativo ? colors.onPrimary : colors.onSurfaceVariant}
                />
                <Txt
                  variant="caption"
                  color={ativo ? colors.onPrimary : colors.onSurfaceVariant}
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
  // Selecionado = o laranja da marca, com ícone e texto brancos.
  //
  // Era o `primaryContainer`, um pêssego claro com texto no laranja escuro —
  // e laranja escuro sobre pêssego lê como marrom. Cor de estado tem que ser
  // inequívoca: ou está ligado, ou não está.
  temaAtivo: { backgroundColor: colors.primary },
});

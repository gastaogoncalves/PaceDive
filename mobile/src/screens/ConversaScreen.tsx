import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { Alerta as Alert, Banner, Loading, Screen, Txt } from '../components';
import { enviarMensagem, getConversa } from '../data/api';
import { useAuth } from '../data/AuthContext';
import type { Mensagem } from '../data/types';
import type { RootStackParamList } from '../navigation/types';
import { humanDate } from '../lib/date';
import { marcarConversaVista } from '../data/novidades';
import { radius, spacing, touch, type, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// De quanto em quanto tempo pergunta se chegou mensagem, com a conversa aberta.
// Sem notificação ainda (item do "O que falta"), é assim que a resposta aparece.
const INTERVALO_MS = 4000;
const MAX = 1000;

function hora(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function diaLocal(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// A conversa 1:1 com um amigo. Cor neutra nos balões — o lado (direita = você)
// já diz quem mandou; o laranja fica só no botão de enviar.
export function ConversaScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const navigation = useNavigation();
  const { perfilId, nome } = useRoute<RouteProp<RootStackParamList, 'Conversa'>>().params;
  const { profile } = useAuth();

  const [mensagens, setMensagens] = useState<Mensagem[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const lista = useRef<FlatList<Mensagem>>(null);
  const ultimoId = useRef(0);

  useEffect(() => {
    navigation.setOptions({ title: nome });
  }, [navigation, nome]);

  const juntar = useCallback((novas: Mensagem[]) => {
    if (novas.length === 0) return;
    setMensagens((atual) => {
      const ids = new Set((atual ?? []).map((m) => m.id));
      const tudo = [...(atual ?? []), ...novas.filter((m) => !ids.has(m.id))];
      ultimoId.current = tudo.reduce((m, x) => Math.max(m, x.id), 0);
      return tudo;
    });
    // Com a conversa aberta, tudo que chegou já foi visto: apaga a bolinha.
    marcarConversaVista(perfilId, novas.reduce((m, x) => Math.max(m, x.id), 0));
  }, [perfilId]);

  useFocusEffect(
    useCallback(() => {
      let vivo = true;
      async function buscar() {
        try {
          const novas = await getConversa(perfilId, ultimoId.current || undefined);
          if (!vivo) return;
          setMensagens((m) => m ?? []);
          juntar(novas);
          setErro(null);
        } catch (e) {
          if (vivo) setErro(e instanceof Error ? e.message : 'Não consegui carregar a conversa.');
        }
      }
      buscar();
      const id = setInterval(buscar, INTERVALO_MS);
      return () => {
        vivo = false;
        clearInterval(id);
      };
    }, [perfilId, juntar]),
  );

  async function enviar() {
    const t = texto.trim();
    if (!t || enviando) return;
    setEnviando(true);
    try {
      juntar([await enviarMensagem(perfilId, t)]);
      setTexto('');
    } catch (e) {
      Alert.alert('Não foi', e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  if (mensagens === null) {
    return <Screen>{erro ? <Banner tone="danger" message={erro} /> : <Loading />}</Screen>;
  }

  return (
    <KeyboardAvoidingView
      style={styles.tela}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {erro && <Banner tone="danger" message={erro} onDismiss={() => setErro(null)} />}
      <FlatList
        ref={lista}
        data={mensagens}
        keyExtractor={(m) => String(m.id)}
        contentContainerStyle={styles.conteudo}
        onContentSizeChange={() => lista.current?.scrollToEnd({ animated: false })}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Txt variant="callout" color={colors.onSurfaceMuted} center style={styles.vazio}>
            Nenhuma mensagem ainda. Mande a primeira pra {nome}.
          </Txt>
        }
        renderItem={({ item, index }) => {
          const minha = item.fromId === profile?.id;
          const dia = diaLocal(item.createdAt);
          const anterior = mensagens[index - 1];
          const novoDia = !anterior || diaLocal(anterior.createdAt) !== dia;
          return (
            <>
              {novoDia && (
                <Txt variant="caption" color={colors.onSurfaceMuted} center style={styles.dia}>
                  {humanDate(dia)}
                </Txt>
              )}
              <View style={[styles.balao, minha ? styles.minha : styles.dele]}>
                <Txt variant="body" selectable>
                  {item.text}
                </Txt>
                <Txt variant="caption" color={colors.onSurfaceMuted} style={styles.hora}>
                  {hora(item.createdAt)}
                </Txt>
              </View>
            </>
          );
        }}
      />
      <View style={styles.barra}>
        <TextInput
          value={texto}
          onChangeText={setTexto}
          placeholder="Mensagem"
          placeholderTextColor={colors.onSurfaceMuted}
          style={styles.campo}
          multiline
          maxLength={MAX}
        />
        <Pressable
          onPress={enviar}
          disabled={!texto.trim() || enviando}
          accessibilityRole="button"
          accessibilityLabel="Enviar"
          style={[styles.enviar, (!texto.trim() || enviando) && styles.desligado]}
        >
          <Ionicons name="send" size={20} color={colors.onPrimary} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    tela: { flex: 1, backgroundColor: colors.surface },
    conteudo: { padding: spacing.lg, gap: spacing.sm, flexGrow: 1 },
    vazio: { marginTop: spacing.xxl },
    dia: { marginVertical: spacing.sm },
    balao: {
      maxWidth: '80%',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radius.lg,
    },
    minha: { alignSelf: 'flex-end', backgroundColor: colors.surfaceHighest, borderBottomRightRadius: radius.sm },
    dele: { alignSelf: 'flex-start', backgroundColor: colors.surfaceContainer, borderBottomLeftRadius: radius.sm },
    hora: { alignSelf: 'flex-end', marginTop: 2 },
    barra: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: spacing.sm,
      padding: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.outlineVariant,
      backgroundColor: colors.surface,
    },
    campo: {
      ...type.body,
      flex: 1,
      minHeight: touch.min,
      maxHeight: 140,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderRadius: radius.xl,
      backgroundColor: colors.surfaceContainer,
      color: colors.onSurface,
    },
    enviar: {
      width: touch.min,
      height: touch.min,
      borderRadius: radius.pill,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    desligado: { opacity: 0.45 },
  });

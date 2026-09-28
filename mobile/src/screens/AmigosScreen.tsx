import React, { useCallback, useMemo, useState } from 'react';
import { Share, StyleSheet, Switch, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Alerta as Alert,
  Banner,
  Button,
  Card,
  Input,
  LinhaDeAjuste,
  ListaDeAjustes,
  Loading,
  Screen,
  SectionLabel,
  Txt,
} from '../components';
import {
  aceitarAmizade,
  desfazerAmizade,
  getAmigos,
  getFeedDeAmigos,
  pedirAmizade,
  salvarCompartilho,
} from '../data/api';
import { WORKOUT_DAY_LABEL, type Amigos, type Compartilho, type TreinoDeAmigo } from '../data/types';
import type { RootStackParamList } from '../navigation/types';
import { humanDate } from '../lib/date';
import { atualizarNovidades, useNovidades } from '../data/novidades';
import { spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

const CHAVES: { chave: keyof Compartilho; titulo: string; legenda: string; icone: 'barbell-outline' | 'trophy-outline' | 'copy-outline' }[] = [
  { chave: 'treinos', titulo: 'Meus treinos', legenda: 'Dias treinados, semana e sequência', icone: 'barbell-outline' },
  { chave: 'conquistas', titulo: 'Minhas conquistas', legenda: 'As medalhas do seu Perfil', icone: 'trophy-outline' },
  { chave: 'treinoCopiavel', titulo: 'Meu treino pra copiar', legenda: 'Exercícios, séries e repetições (sem carga)', icone: 'copy-outline' },
];

// Perfil → Amigos. O hub social: seu código, os pedidos, a lista de amigos, o
// que eles treinaram e — embaixo — o que VOCÊ mostra a eles. Tudo começa
// desligado: nada seu aparece pra ninguém sem você ligar.
export function AmigosScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [dados, setDados] = useState<Amigos | null>(null);
  const [feed, setFeed] = useState<TreinoDeAmigo[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [codigo, setCodigo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const { conversas } = useNovidades();

  const carregar = useCallback(async () => {
    try {
      const [a, f] = await Promise.all([getAmigos(), getFeedDeAmigos().catch(() => [])]);
      setDados(a);
      setFeed(f);
      setErro(null);
      atualizarNovidades();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui carregar os amigos.');
    }
  }, []);

  // Recarrega ao voltar pra tela: um pedido aceito lá fora já aparece.
  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  async function adicionar() {
    if (!codigo.trim()) return;
    setEnviando(true);
    try {
      const r = await pedirAmizade(codigo);
      setCodigo('');
      Alert.alert(
        r.status === 'aceita' ? 'Agora vocês são amigos' : 'Pedido enviado',
        r.status === 'aceita' ? undefined : 'Aparece aqui quando ele aceitar.',
      );
      carregar();
    } catch (e) {
      Alert.alert('Não deu certo', e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  async function mudar(chave: keyof Compartilho, valor: boolean) {
    if (!dados) return;
    // Muda na hora e volta se o servidor recusar.
    const antes = dados.compartilho;
    setDados({ ...dados, compartilho: { ...antes, [chave]: valor } });
    try {
      await salvarCompartilho({ [chave]: valor });
    } catch (e) {
      setDados((d) => (d ? { ...d, compartilho: antes } : d));
      Alert.alert('Não consegui salvar', e instanceof Error ? e.message : 'Tente de novo.');
    }
  }

  async function acao(fn: () => Promise<void>) {
    try {
      await fn();
      carregar();
    } catch (e) {
      Alert.alert('Não deu certo', e instanceof Error ? e.message : 'Tente de novo.');
    }
  }

  if (!dados) {
    return (
      <Screen>
        {erro ? <Banner tone="danger" message={erro} onRetry={carregar} /> : <Loading />}
      </Screen>
    );
  }

  return (
    <Screen>
      {erro && <Banner tone="danger" message={erro} onRetry={carregar} onDismiss={() => setErro(null)} />}

      <Card>
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          Seu código de amigo
        </Txt>
        <View style={styles.linhaCodigo}>
          <Txt variant="numericLarge" style={styles.codigo} selectable>
            {dados.codigo}
          </Txt>
          <Button
            variant="secondary"
            icon="share-social-outline"
            label="Enviar"
            onPress={() =>
              Share.share({ message: `Me adiciona no PaceDive! Meu código de amigo é ${dados.codigo}` }).catch(() => {})
            }
          />
        </View>
        <View style={styles.linhaAdicionar}>
          <Input
            flexible
            placeholder="Código do amigo"
            value={codigo}
            onChangeText={(t) => setCodigo(t.toUpperCase())}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={8}
            onSubmitEditing={adicionar}
          />
          <Button label="Adicionar" onPress={adicionar} loading={enviando} disabled={!codigo.trim()} />
        </View>
      </Card>

      {dados.recebidos.length > 0 && (
        <>
          <SectionLabel>Pedidos pra você</SectionLabel>
          <ListaDeAjustes>
            {dados.recebidos.map((p) => (
              <LinhaDeAjuste
                key={p.amizadeId}
                icone="person-add-outline"
                titulo={p.nome}
                legenda="Quer ser seu amigo"
                direita={
                  <View style={styles.botoes}>
                    <Button
                      variant="ghost"
                      icon="close"
                      onPress={() => acao(() => desfazerAmizade(p.amizadeId))}
                    />
                    <Button label="Aceitar" onPress={() => acao(() => aceitarAmizade(p.amizadeId))} />
                  </View>
                }
              />
            ))}
          </ListaDeAjustes>
        </>
      )}

      <SectionLabel>Amigos</SectionLabel>
      <ListaDeAjustes>
        {dados.amigos.length === 0 && dados.enviados.length === 0 ? (
          <LinhaDeAjuste
            icone="people-outline"
            titulo="Nenhum amigo ainda"
            legenda="Mande seu código ou digite o de alguém acima"
          />
        ) : null}
        {dados.amigos.map((p) => (
          <LinhaDeAjuste
            key={p.amizadeId}
            icone="person-outline"
            titulo={p.nome}
            legenda={conversas.includes(p.perfilId) ? 'Mensagem nova' : undefined}
            selo={conversas.includes(p.perfilId) ? 1 : undefined}
            onPress={() => navigation.navigate('Amigo', { perfilId: p.perfilId, nome: p.nome, amizadeId: p.amizadeId })}
          />
        ))}
        {dados.enviados.map((p) => (
          <LinhaDeAjuste
            key={p.amizadeId}
            icone="hourglass-outline"
            titulo={p.nome}
            legenda="Esperando aceitar"
            detalhe="Cancelar"
            onPress={() => acao(() => desfazerAmizade(p.amizadeId))}
          />
        ))}
      </ListaDeAjustes>

      {feed.length > 0 && (
        <>
          <SectionLabel>Treinos dos amigos</SectionLabel>
          <ListaDeAjustes>
            {feed.slice(0, 15).map((t) => (
              <LinhaDeAjuste
                key={t.id}
                icone="barbell-outline"
                titulo={`${t.nome} treinou`}
                legenda={`${WORKOUT_DAY_LABEL[t.day] ?? t.day} · ${humanDate(t.date)}`}
              />
            ))}
          </ListaDeAjustes>
        </>
      )}

      <SectionLabel>O que seus amigos veem</SectionLabel>
      <ListaDeAjustes>
        {CHAVES.map((c) => (
          <LinhaDeAjuste
            key={c.chave}
            icone={c.icone}
            titulo={c.titulo}
            legenda={c.legenda}
            onPress={() => mudar(c.chave, !dados.compartilho[c.chave])}
            acessibilidade={{ role: 'switch', checked: dados.compartilho[c.chave] }}
            direita={
              <Switch
                value={dados.compartilho[c.chave]}
                onValueChange={(v) => mudar(c.chave, v)}
                trackColor={{ false: colors.surfaceHighest, true: colors.primaryContainer }}
                thumbColor={dados.compartilho[c.chave] ? colors.primary : colors.outline}
              />
            }
          />
        ))}
      </ListaDeAjustes>
      <Txt variant="caption" color={colors.onSurfaceMuted} style={styles.nota}>
        Dinheiro nunca é compartilhado. Vale pra todos os seus amigos.
      </Txt>
    </Screen>
  );
}

const criarEstilos = (_colors: Paleta) =>
  StyleSheet.create({
    linhaCodigo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
    codigo: { letterSpacing: 4 },
    linhaAdicionar: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, marginTop: spacing.md },
    botoes: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    nota: { paddingHorizontal: spacing.sm },
  });

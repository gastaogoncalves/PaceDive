import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Alerta as Alert,
  Banner,
  Button,
  Card,
  LinhaDeAjuste,
  ListaDeAjustes,
  Loading,
  PrateleiraDeConquistas,
  Screen,
  SectionLabel,
  Txt,
} from '../components';
import { addWorkoutExercise, desfazerAmizade, getPerfilDeAmigo, getWorkout } from '../data/api';
import { WORKOUT_DAY_LABEL, type PerfilDeAmigo } from '../data/types';
import type { RootStackParamList } from '../navigation/types';
import { humanDate } from '../lib/date';
import { conquistas } from '../lib/perfil';
import { spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

type Exercicio = NonNullable<PerfilDeAmigo['exercicios']>[number];

// O perfil de um amigo: só o que ele escolheu mostrar. Daqui dá pra copiar
// uma divisão do treino dele pro seu e abrir a conversa.
export function AmigoScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { perfilId, nome, amizadeId } = useRoute<RouteProp<RootStackParamList, 'Amigo'>>().params;

  const [perfil, setPerfil] = useState<PerfilDeAmigo | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [copiando, setCopiando] = useState<string | null>(null);

  const carregar = useCallback(() => {
    getPerfilDeAmigo(perfilId)
      .then((p) => {
        setPerfil(p);
        setErro(null);
      })
      .catch((e) => setErro(e instanceof Error ? e.message : 'Não consegui abrir o perfil.'));
  }, [perfilId]);

  useEffect(() => {
    navigation.setOptions({ title: nome });
    carregar();
  }, [carregar, navigation, nome]);

  // As divisões do treino dele, na ordem em que vieram.
  const divisoes = useMemo(() => {
    const mapa = new Map<string, Exercicio[]>();
    for (const e of perfil?.exercicios ?? []) mapa.set(e.day, [...(mapa.get(e.day) ?? []), e]);
    return [...mapa.entries()];
  }, [perfil]);

  async function copiar(dia: string, exercicios: Exercicio[]) {
    setCopiando(dia);
    try {
      // Entra DEPOIS do que você já tem nessa divisão, sem apagar nada.
      const meus = (await getWorkout()).filter((e) => e.day === dia);
      let posicao = meus.reduce((m, e) => Math.max(m, e.position + 1), 0);
      for (const e of exercicios) {
        await addWorkoutExercise({ ...e, position: posicao++, weight: null });
      }
      Alert.alert('Copiado', `${exercicios.length} exercícios foram pro seu treino de ${WORKOUT_DAY_LABEL[dia] ?? dia}.`);
    } catch (e) {
      Alert.alert('Não consegui copiar', e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setCopiando(null);
    }
  }

  function confirmarCopia(dia: string, exercicios: Exercicio[]) {
    Alert.alert(
      `Copiar ${WORKOUT_DAY_LABEL[dia] ?? dia}?`,
      `Os ${exercicios.length} exercícios entram no fim do seu treino dessa divisão. Nada seu é apagado.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Copiar', onPress: () => copiar(dia, exercicios) },
      ],
    );
  }

  function confirmarDesfazer() {
    Alert.alert(`Desfazer amizade com ${nome}?`, 'Vocês param de ver os treinos um do outro e a conversa fecha.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Desfazer',
        style: 'destructive',
        onPress: async () => {
          await desfazerAmizade(amizadeId).catch(() => {});
          navigation.goBack();
        },
      },
    ]);
  }

  if (!perfil) {
    return <Screen>{erro ? <Banner tone="danger" message={erro} onRetry={carregar} /> : <Loading />}</Screen>;
  }

  const nadaAberto = !perfil.treinos && !perfil.totais && !perfil.exercicios;

  return (
    <Screen>
      {erro && <Banner tone="danger" message={erro} onRetry={carregar} onDismiss={() => setErro(null)} />}

      <Button
        full
        icon="chatbubble-outline"
        label="Conversar"
        onPress={() => navigation.navigate('Conversa', { perfilId, nome })}
      />

      {nadaAberto && (
        <Card>
          <Txt variant="body" color={colors.onSurfaceVariant}>
            {nome} ainda não compartilhou treinos nem conquistas.
          </Txt>
        </Card>
      )}

      {perfil.treinos && (
        <Card>
          <View style={styles.destaques}>
            {[
              { valor: perfil.treinos.semana, rotulo: 'nesta semana', icone: 'calendar-outline' as const },
              {
                valor: perfil.treinos.sequencia,
                rotulo: perfil.treinos.sequencia === 1 ? 'semana seguida' : 'semanas seguidas',
                icone: 'flame-outline' as const,
              },
              { valor: perfil.treinos.total, rotulo: 'treinos', icone: 'barbell-outline' as const },
            ].map((d, i) => (
              <View key={d.rotulo} style={[styles.destaque, i > 0 && styles.separado]}>
                <Ionicons name={d.icone} size={16} color={colors.onSurfaceMuted} />
                <Txt variant="numericLarge">{String(d.valor)}</Txt>
                <Txt variant="caption" color={colors.onSurfaceMuted} center>
                  {d.rotulo}
                </Txt>
              </View>
            ))}
          </View>
        </Card>
      )}

      {perfil.totais && (
        <>
          <SectionLabel>Conquistas</SectionLabel>
          <PrateleiraDeConquistas marcos={conquistas(perfil.totais)} />
        </>
      )}

      {perfil.treinos && perfil.treinos.recentes.length > 0 && (
        <>
          <SectionLabel>Últimos treinos</SectionLabel>
          <ListaDeAjustes>
            {perfil.treinos.recentes.slice(0, 5).map((t, i) => (
              <LinhaDeAjuste
                key={`${t.date}-${i}`}
                icone="barbell-outline"
                titulo={WORKOUT_DAY_LABEL[t.day] ?? t.day}
                legenda={humanDate(t.date)}
              />
            ))}
          </ListaDeAjustes>
        </>
      )}

      {divisoes.length > 0 && (
        <>
          <SectionLabel>{`Treino de ${nome}`}</SectionLabel>
          {divisoes.map(([dia, exercicios]) => (
            <Card key={dia}>
              <View style={styles.cabecalhoDivisao}>
                <Txt variant="subheading">{WORKOUT_DAY_LABEL[dia] ?? dia}</Txt>
                <Button
                  variant="secondary"
                  icon="copy-outline"
                  label="Copiar"
                  loading={copiando === dia}
                  onPress={() => confirmarCopia(dia, exercicios)}
                />
              </View>
              {exercicios.map((e, i) => (
                <View key={`${e.name}-${i}`} style={styles.exercicio}>
                  <Txt variant="body" numberOfLines={1} style={styles.flex}>
                    {e.name}
                  </Txt>
                  <Txt variant="callout" color={colors.onSurfaceVariant}>
                    {e.sets}×{e.reps}
                  </Txt>
                </View>
              ))}
            </Card>
          ))}
        </>
      )}

      <ListaDeAjustes>
        <LinhaDeAjuste icone="person-remove-outline" titulo="Desfazer amizade" onPress={confirmarDesfazer} perigo />
      </ListaDeAjustes>
    </Screen>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    flex: { flex: 1 },
    destaques: { flexDirection: 'row' },
    destaque: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: spacing.xs },
    separado: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.outlineVariant },
    cabecalhoDivisao: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
    },
    exercicio: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingVertical: spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.outlineVariant,
    },
  });

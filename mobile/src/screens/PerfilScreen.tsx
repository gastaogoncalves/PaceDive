import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Banner,
  EditarValor,
  ListaDeAjustes,
  LinhaDeAjuste,
  Loading,
  PersonalizarPerfil,
  Screen,
  SectionLabel,
  Txt,
  type CampoEdicao,
} from '../components';
import { useResource } from '../data/useResource';
import { getHabits, getLocal, getSettings, getTasks, getTimings, getWorkoutLogs, updateSettings } from '../data/api';
import { useAuth } from '../data/AuthContext';
import type { Local, Settings } from '../data/types';
import type { RootStackParamList } from '../navigation/types';
import { radius, spacing, useCores, useTema } from '../theme';
import type { Paleta } from '../theme/paletas';
import { todayISO } from '../lib/date';
import { conquistas, metaSemanal, semanasSeguidas, treinosNaSemana, type Conquista } from '../lib/perfil';

const EMPTY: Settings = { monthlyBudget: 0, displayName: '', avatarUri: null, accentColor: null, theme: 'claro' };

// Os números do Perfil. Cada um é buscado à parte e falha sozinho: sem a
// tabela do contador, por exemplo, só as medições ficam em zero.
interface Numeros {
  datasDeTreino: string[];
  meta: number | null;
  tarefasFeitas: number;
  medicoes: number;
}

async function buscarNumeros(): Promise<Numeros> {
  const [logs, habitos, tarefas, medicoes] = await Promise.allSettled([
    getWorkoutLogs(),
    getHabits(),
    getTasks(),
    getTimings(),
  ]);
  return {
    datasDeTreino: logs.status === 'fulfilled' ? logs.value.map((l) => l.date) : [],
    meta: habitos.status === 'fulfilled' ? metaSemanal(habitos.value) : null,
    tarefasFeitas: tarefas.status === 'fulfilled' ? tarefas.value.filter((t) => t.done).length : 0,
    medicoes: medicoes.status === 'fulfilled' ? medicoes.value.length : 0,
  };
}

// O Perfil: quem você é e como está indo (topo com o anel da semana), o que já
// conquistou (marcos, pra competir consigo mesmo — a ideia do Nike Run Club),
// e um menu pras subtelas: Personalização, Configurações e Sobre. Os ajustes
// moram nelas, não aqui — a tela principal fica sobre você (pedido do dono).
export function PerfilScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { profile, sair } = useAuth();
  const { atualizar: atualizarAparencia } = useTema();
  const { data, primeiraCarga, error, clearError, reload, setData } = useResource(getSettings, EMPTY);

  const [numeros, setNumeros] = useState<Numeros | null>(null);
  useEffect(() => {
    buscarNumeros().then(setNumeros);
  }, []);

  const [local, setLocal] = useState<Local | null>(null);
  useEffect(() => {
    getLocal().then(setLocal).catch(() => setLocal(null));
  }, []);

  const [editandoNome, setEditandoNome] = useState<CampoEdicao[] | null>(null);

  async function salvarNome(v: Record<string, string>) {
    const next = await updateSettings({ displayName: v.nome.trim() });
    setData(next);
    // O nome aparece em outras telas (Home): vai pro contexto também.
    atualizarAparencia({ displayName: next.displayName });
    setEditandoNome(null);
  }

  if (primeiraCarga) return <Screen><Loading /></Screen>;

  const hoje = todayISO();
  const n = numeros;
  const feitosNaSemana = n ? treinosNaSemana(n.datasDeTreino, hoje) : 0;
  const sequencia = n ? semanasSeguidas(n.datasDeTreino, hoje) : 0;
  const totalDeTreinos = n ? new Set(n.datasDeTreino).size : 0;
  const marcos: Conquista[] = n
    ? conquistas({
        treinos: totalDeTreinos,
        semanasSeguidas: sequencia,
        tarefasFeitas: n.tarefasFeitas,
        medicoes: n.medicoes,
      })
    : [];

  return (
    <Screen>
      {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

      <PersonalizarPerfil
        settings={data}
        local={local ? `${local.cidade}, ${local.uf}` : null}
        semana={{ feitos: feitosNaSemana, meta: n?.meta ?? null }}
        destaques={[
          { valor: String(totalDeTreinos), rotulo: 'treinos', icone: 'barbell-outline' },
          { valor: String(sequencia), rotulo: sequencia === 1 ? 'semana seguida' : 'semanas seguidas', icone: 'flame-outline' },
          { valor: String(n?.tarefasFeitas ?? 0), rotulo: 'tarefas feitas', icone: 'checkmark-done-outline' },
        ]}
        onTocarNome={() =>
          setEditandoNome([
            { chave: 'nome', rotulo: 'Nome', valor: data.displayName === 'Você' ? '' : data.displayName, placeholder: 'Seu nome' },
          ])
        }
        onMudar={(patch) => {
          // vai pro contexto: a foto reflete no app inteiro na hora
          atualizarAparencia(patch);
          setData({ ...data, ...patch });
        }}
      />

      {marcos.length > 0 && (
        <>
          <SectionLabel>Conquistas</SectionLabel>
          {/* Uma prateleira que rola de lado: as feitas acesas, e a próxima de
              cada trilha apagada, com quanto falta. */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.prateleira}>
            {marcos.map((c) => (
              <View key={c.id} style={styles.medalha}>
                <View style={[styles.selo, c.feita ? styles.seloFeito : styles.seloPendente]}>
                  <Ionicons
                    name={c.icone as keyof typeof Ionicons.glyphMap}
                    size={24}
                    color={c.feita ? colors.onPrimary : colors.onSurfaceMuted}
                  />
                </View>
                <Txt variant="caption" center numberOfLines={2} color={c.feita ? colors.onSurface : colors.onSurfaceMuted}>
                  {c.titulo}
                </Txt>
                {!c.feita && (
                  <View style={styles.trilhaProgresso}>
                    <View
                      style={[
                        styles.progresso,
                        { width: `${Math.min(100, (c.atual / c.alvo) * 100)}%` },
                      ]}
                    />
                  </View>
                )}
              </View>
            ))}
          </ScrollView>
        </>
      )}

      <SectionLabel>Mais</SectionLabel>
      <ListaDeAjustes>
        <LinhaDeAjuste
          icone="color-palette-outline"
          titulo="Personalização"
          legenda="Tema, salário e local"
          onPress={() => navigation.navigate('Personalizacao')}
        />
        <LinhaDeAjuste
          icone="shield-checkmark-outline"
          titulo="Configurações"
          legenda="Digital e senha"
          onPress={() => navigation.navigate('Configuracoes')}
        />
        <LinhaDeAjuste
          icone="information-circle-outline"
          titulo="Sobre"
          legenda="Versão, atualização e créditos"
          onPress={() => navigation.navigate('Sobre')}
        />
      </ListaDeAjustes>

      <ListaDeAjustes>
        <LinhaDeAjuste
          icone="log-out-outline"
          titulo="Sair"
          legenda={profile?.name ? `Perfil ativo: ${profile.name}` : undefined}
          onPress={sair}
          perigo
        />
      </ListaDeAjustes>

      <EditarValor
        // Remonta a cada abertura: o campo nasce preenchido com o nome atual.
        key={editandoNome ? 'nome' : 'fechado'}
        titulo="Seu nome"
        campos={editandoNome}
        onFechar={() => setEditandoNome(null)}
        onSalvar={salvarNome}
      />
    </Screen>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    prateleira: { gap: spacing.md, paddingRight: spacing.lg },
    medalha: {
      width: 96,
      alignItems: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.lg,
      backgroundColor: colors.surfaceContainer,
    },
    selo: { width: 52, height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
    seloPendente: {
      backgroundColor: colors.surfaceHigh,
      borderWidth: 1.5,
      borderColor: colors.outlineVariant,
      borderStyle: 'dashed',
    },
    trilhaProgresso: {
      width: '80%',
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.surfaceHigh,
      overflow: 'hidden',
      marginTop: 2,
    },
    progresso: { height: 4, backgroundColor: colors.primary },
    // Laranja = conquistado. É a única cor da prateleira: diz "já tem".
    seloFeito: { backgroundColor: colors.primary },
  });

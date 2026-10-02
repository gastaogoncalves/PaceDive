import React, { useEffect, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Banner,
  EditarValor,
  Gaveta,
  ListaDeAjustes,
  LinhaDeAjuste,
  Loading,
  PersonalizarPerfil,
  PrateleiraDeConquistas,
  SectionLabel,
  Txt,
  type CampoEdicao,
} from '../components';
import { useResource } from '../data/useResource';
import { getHabits, getLocal, getSettings, getTasks, getTimings, getWorkoutLogs, updateSettings } from '../data/api';
import { useAuth } from '../data/AuthContext';
import { useNovidades } from '../data/novidades';
import type { Local, Settings } from '../data/types';
import type { RootStackParamList } from '../navigation/types';
import { useTema } from '../theme';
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

// Os últimos números vistos, pra próxima abertura da gaveta já mostrar as
// conquistas na hora (e atualizar por trás). Antes elas só apareciam depois
// das 4 buscas e empurravam o menu pra baixo (dono, 02/10).
let ultimosNumeros: Numeros | null = null;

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
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { sair } = useAuth();
  const novidades = useNovidades();
  const { atualizar: atualizarAparencia } = useTema();
  const { data, primeiraCarga, error, clearError, reload, setData } = useResource(getSettings, EMPTY);

  const [numeros, setNumeros] = useState<Numeros | null>(ultimosNumeros);
  useEffect(() => {
    buscarNumeros().then((n) => {
      ultimosNumeros = n;
      setNumeros(n);
    });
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

  if (primeiraCarga) return <Gaveta titulo="Perfil"><Loading /></Gaveta>;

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
    <Gaveta titulo="Perfil">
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

      {/* O lugar das conquistas existe desde o começo (cartões vazios do
          mesmo tamanho enquanto os números chegam): nada empurra o menu. */}
      <SectionLabel>Conquistas</SectionLabel>
      <PrateleiraDeConquistas marcos={marcos} carregando={!n} />

      {/* Só o título em cada linha: a gaveta tem 72% da tela e as legendas
          ("Tema, salário e local"…) apertavam tudo — pedido do dono. O selo
          +N de Amigos continua avisando as novidades. */}
      <SectionLabel>Mais</SectionLabel>
      <ListaDeAjustes>
        <LinhaDeAjuste
          icone="people-outline"
          mci="account-group-outline"
          iconeSolto
          titulo="Amigos"
          selo={novidades.total}
          onPress={() => navigation.navigate('Amigos')}
        />
        <LinhaDeAjuste
          icone="color-palette-outline"
          mci="palette-outline"
          iconeSolto
          titulo="Personalização"
          onPress={() => navigation.navigate('Personalizacao')}
        />
        <LinhaDeAjuste
          icone="shield-checkmark-outline"
          mci="cog-outline"
          iconeSolto
          titulo="Configurações"
          onPress={() => navigation.navigate('Configuracoes')}
        />
        <LinhaDeAjuste
          icone="star-outline"
          mci="star-outline"
          iconeSolto
          titulo="Avaliar o app"
          onPress={() => navigation.navigate('Avaliar')}
        />
        <LinhaDeAjuste
          icone="information-circle-outline"
          mci="information-outline"
          iconeSolto
          titulo="Sobre"
          onPress={() => navigation.navigate('Sobre')}
        />
      </ListaDeAjustes>

      <ListaDeAjustes>
        <LinhaDeAjuste
          icone="log-out-outline"
          mci="logout"
          iconeSolto
          titulo="Sair"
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
    </Gaveta>
  );
}

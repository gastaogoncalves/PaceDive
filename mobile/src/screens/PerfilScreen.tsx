import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Updates from 'expo-updates';
import { SecurityLevel } from 'expo-local-authentication';
import {
  estimarSegundos,
  formatarBytes,
  formatarEspera,
  tamanhoDoDownload,
} from '../lib/atualizacao';
import { medirVelocidade } from '../data/velocidade';
import {
  Banner,
  EditarValor,
  EscolherLocal,
  Loading,
  PersonalizarPerfil,
  Screen,
  SectionLabel,
  Txt,
  type CampoEdicao,
} from '../components';
import {
  comoSeChama,
  definirBiometria,
  estadoBiometria,
  pedirDigital,
  type EstadoBiometria,
} from '../lib/biometria';
import { paraCampo, paraNumero } from '../lib/numero';
import { useResource } from '../data/useResource';
import {
  definirSalarioMensal,
  getHabits,
  getLocal,
  getSettings,
  getTasks,
  getTimings,
  getWorkoutLogs,
  salvarLocal,
  trocarSenha,
  updateSettings,
} from '../data/api';
import { useAuth } from '../data/AuthContext';
import { MEDIA_ATTRIBUTION } from '../data/exercises';
import { TEMAS, TEMA_LABEL, type Local, type Settings } from '../data/types';
import { radius, spacing, touch, useCores, useTema } from '../theme';
import type { Paleta } from '../theme/paletas';
import { money, todayISO } from '../lib/date';
import { conquistas, metaSemanal, semanasSeguidas, treinosNaSemana, type Conquista } from '../lib/perfil';
import { Alerta as Alert } from '../components';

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

// O Perfil em três partes: quem você é e como está indo (topo com o anel da
// semana), o que já conquistou (marcos, pra competir consigo mesmo — a ideia
// do Nike Run Club), e os ajustes, numa lista só com ícone em cada linha.
export function PerfilScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { profile, sair } = useAuth();
  const { atualizar: atualizarAparencia, trocarTema, settings: doTema } = useTema();
  const { data, primeiraCarga, error, clearError, reload, setData } = useResource(getSettings, EMPTY);
  const [checando, setChecando] = useState(false);

  const [numeros, setNumeros] = useState<Numeros | null>(null);
  useEffect(() => {
    buscarNumeros().then(setNumeros);
  }, []);

  // O local dos feriados. `undefined` = o servidor ainda não tem a tabela:
  // a linha some, como a flag do calendário.
  const [local, setLocal] = useState<Local | null | undefined>(undefined);
  const [escolhendoLocal, setEscolhendoLocal] = useState(false);
  useEffect(() => {
    getLocal().then(setLocal).catch(() => setLocal(undefined));
  }, []);

  const [editandoNome, setEditandoNome] = useState<CampoEdicao[] | null>(null);
  const [editandoSalario, setEditandoSalario] = useState<CampoEdicao[] | null>(null);

  async function salvarNome(v: Record<string, string>) {
    const next = await updateSettings({ displayName: v.nome.trim() });
    setData(next);
    // O nome aparece em outras telas (Home): vai pro contexto também.
    atualizarAparencia({ displayName: next.displayName });
    setEditandoNome(null);
  }

  async function salvarSalario(v: Record<string, string>) {
    const valor = paraNumero(v.salario);
    const next = await updateSettings({ monthlyBudget: valor });
    setData(next);
    setEditandoSalario(null);
    // O salário vai DIRETO pro Financeiro, como entrada mensal.
    // `definirSalarioMensal` é idempotente: atualiza a entrada "Salário" que
    // já existe em vez de somar outra.
    try {
      await definirSalarioMensal(valor);
    } catch (e) {
      // O perfil JÁ foi salvo. Falhar aqui não pode desfazer aquilo nem
      // virar "não consegui salvar", que seria mentira.
      Alert.alert(
        'Salvei o salário, mas não a entrada',
        `Ele não entrou no Financeiro: ${e instanceof Error ? e.message : 'erro desconhecido'}`,
      );
    }
  }

  // Estado da biometria: hardware, cadastro no sistema e preferência do app.
  const [bio, setBio] = useState<EstadoBiometria>({
    temHardware: false,
    cadastrada: false,
    ativa: false,
    indisponivel: false,
    nivel: SecurityLevel.NONE,
  });
  const [metodo, setMetodo] = useState('digital');

  useEffect(() => {
    estadoBiometria().then(setBio);
    comoSeChama().then(setMetodo);
  }, []);

  const [trocando, setTrocando] = useState<CampoEdicao[] | null>(null);

  const abrirTrocaDeSenha = () =>
    setTrocando([
      { chave: 'atual', rotulo: 'Senha atual', valor: '', tipo: 'senha' },
      { chave: 'nova', rotulo: 'Senha nova', valor: '', tipo: 'senha', placeholder: 'mínimo 8 caracteres' },
      { chave: 'confirma', rotulo: 'Repita a senha nova', valor: '', tipo: 'senha' },
    ]);

  async function salvarSenha(v: Record<string, string>) {
    // Confere a repetição AQUI, antes de mandar: errar a nova senha e só
    // descobrir no próximo login é o pior jeito de descobrir.
    if (v.nova !== v.confirma) throw new Error("As duas senhas novas não batem.");
    await trocarSenha(v.atual, v.nova);
    setTrocando(null);
    Alert.alert('Senha trocada', 'Os outros aparelhos foram desconectados.');
  }

  async function alternarBiometria() {
    const ligando = !bio.ativa;

    // Ao LIGAR, confirma o dedo na hora. Ligar sem testar deixaria você
    // descobrir que o leitor não funciona só no próximo boot — já trancado
    // para fora.
    if (ligando) {
      const r = await pedirDigital(`Confirme sua ${metodo} para ativar`);
      if (!r.ok) {
        if (!r.cancelado) {
          Alert.alert('Não consegui confirmar', `${r.erro}

A trava não foi ativada.`);
        }
        return;
      }
    }

    await definirBiometria(ligando);
    setBio((a) => ({ ...a, ativa: ligando }));

    // Confirma em palavras. Antes salvava calado, e ligar um recurso de
    // segurança sem retorno nenhum parece que não funcionou.
    Alert.alert(
      ligando ? 'Ativado' : 'Desativado',
      ligando
        ? `Da próxima vez, o PaceDive vai pedir sua ${metodo} para abrir.`
        : 'O app volta a abrir direto, sem pedir nada.',
    );
  }

  // Atualização DENTRO do app: baixa só o JavaScript novo do nosso próprio
  // servidor de updates e reinicia. Sem baixar APK, sem reinstalar.
  async function checarAtualizacao() {
    // Na web não há pacote instalado: o site sempre abre na versão publicada,
    // e recarregar é buscar de novo.
    if (Platform.OS === 'web') {
      window.location.reload();
      return;
    }

    setChecando(true);
    try {
      if (__DEV__) {
        Alert.alert('Modo desenvolvimento', 'Updates OTA só funcionam no APK instalado.');
        return;
      }

      const r = await Updates.checkForUpdateAsync();
      if (!r.isAvailable) {
        Alert.alert('Tudo em dia', 'Você já está na versão mais recente.');
        return;
      }

      const detalhe = await descreverAtualizacao(r.manifest);
      Alert.alert('Atualização disponível', `${detalhe}Baixar agora? O app reinicia ao terminar.`, [
        { text: 'Agora não', style: 'cancel' },
        {
          text: 'Atualizar',
          onPress: async () => {
            setChecando(true);
            try {
              await Updates.fetchUpdateAsync();
              await Updates.reloadAsync(); // reinicia já com o código novo
            } catch (e) {
              Alert.alert('Falhou', e instanceof Error ? e.message : 'Tente de novo.');
            } finally {
              setChecando(false);
            }
          },
        },
      ]);
    } catch (e) {
      Alert.alert('Não consegui checar', e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setChecando(false);
    }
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

  const linhaBio = bio.temHardware && bio.cadastrada;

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

      <SectionLabel>Ajustes</SectionLabel>
      <View style={styles.lista}>
        <View style={styles.linha}>
          <IconeNeutro icone={doTema.theme === 'escuro' ? 'moon-outline' : 'sunny-outline'} />
          <Txt variant="bodyMedium" style={styles.flex}>
            Tema
          </Txt>
          <View style={styles.segmentos}>
            {TEMAS.map((t) => {
              const ativo = doTema.theme === t;
              return (
                <Pressable
                  key={t}
                  onPress={(e) => trocarTema(t, { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })}
                  accessibilityRole="button"
                  accessibilityState={{ selected: ativo }}
                  style={[styles.segmento, ativo && styles.segmentoAtivo]}
                >
                  <Txt variant="caption" color={ativo ? colors.onPrimary : colors.onSurfaceVariant}>
                    {TEMA_LABEL[t]}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Linha
          icone="cash-outline"
          titulo="Salário mensal"
          detalhe={data.monthlyBudget > 0 ? money(data.monthlyBudget) : 'Definir'}
          onPress={() =>
            setEditandoSalario([
              {
                chave: 'salario',
                rotulo: 'Salário mensal (R$)',
                valor: data.monthlyBudget > 0 ? paraCampo(data.monthlyBudget) : '',
                tipo: 'dinheiro',
                placeholder: '2500,00',
              },
            ])
          }
        />

        {local !== undefined && (
          <Linha
            icone="location-outline"
            titulo="Local"
            legenda={local ? `${local.cidade}, ${local.uf} · feriados do calendário` : 'Define os feriados do calendário'}
            detalhe={local ? undefined : 'Definir'}
            onPress={() => setEscolhendoLocal(true)}
          />
        )}

        {linhaBio && (
          <Pressable
            style={styles.linha}
            onPress={alternarBiometria}
            accessibilityRole="switch"
            accessibilityState={{ checked: bio.ativa }}
          >
            <IconeNeutro icone="finger-print-outline" />
            <View style={styles.flex}>
              <Txt variant="bodyMedium">Desbloquear com {metodo}</Txt>
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                {bio.ativa ? `Pede sua ${metodo} ao abrir o app` : 'O app abre direto, sem pedir nada'}
              </Txt>
            </View>
            <Switch
              value={bio.ativa}
              onValueChange={alternarBiometria}
              trackColor={{ false: colors.surfaceHighest, true: colors.primaryContainer }}
              thumbColor={bio.ativa ? colors.primary : colors.outline}
            />
          </Pressable>
        )}
        {/* Quando não dá pra oferecer, DIZ o motivo. Sumir da tela é
            indistinguível de aparelho sem leitor. */}
        {!bio.indisponivel && bio.temHardware && !bio.cadastrada && (
          <View style={styles.linha}>
            <IconeNeutro icone="finger-print-outline" />
            <View style={styles.flex}>
              <Txt variant="bodyMedium">Desbloqueio por digital</Txt>
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                Cadastre uma digital nos ajustes do Android para usar aqui
              </Txt>
            </View>
          </View>
        )}

        <Linha
          icone="key-outline"
          titulo="Trocar senha"
          legenda="Desconecta os outros aparelhos"
          onPress={abrirTrocaDeSenha}
        />
      </View>

      <SectionLabel>Aplicativo</SectionLabel>
      <View style={styles.lista}>
        {/* Sem número de versão: é informação de quem desenvolve, não de quem
            usa. O que interessa é a ação — e ela diz por si se havia algo novo. */}
        <Linha
          icone="cloud-download-outline"
          titulo={checando ? 'Procurando…' : 'Buscar atualização'}
          onPress={checando ? undefined : checarAtualizacao}
        />
        <Linha
          icone="log-out-outline"
          titulo="Sair"
          legenda={profile?.name ? `Perfil ativo: ${profile.name}` : undefined}
          onPress={sair}
          perigo
        />
      </View>

      {/* A licença do banco de exercícios exige esse crédito; ele vive aqui
          em vez de aparecer em toda tela de treino. */}
      <Txt variant="caption" color={colors.onSurfaceMuted} center style={styles.creditos}>
        Animações dos exercícios: {MEDIA_ATTRIBUTION}.
      </Txt>

      <EditarValor
        // Remonta a cada abertura: o campo nasce preenchido com o nome atual.
        key={editandoNome ? 'nome' : 'fechado'}
        titulo="Seu nome"
        campos={editandoNome}
        onFechar={() => setEditandoNome(null)}
        onSalvar={salvarNome}
      />

      <EditarValor
        key={editandoSalario ? 'salario' : 'fechado-salario'}
        titulo="Salário mensal"
        campos={editandoSalario}
        onFechar={() => setEditandoSalario(null)}
        onSalvar={salvarSalario}
      />

      <EscolherLocal
        visivel={escolhendoLocal}
        onFechar={() => setEscolhendoLocal(false)}
        onEscolher={async (c) => {
          // Trocar de cidade não mexe na flag do calendário; a primeira vez
          // já liga, porque é pra isso que se escolhe a cidade.
          setLocal(await salvarLocal({ ibge: c.ibge, ...(local ? {} : { feriados: true }) }));
          setEscolhendoLocal(false);
        }}
      />

      <EditarValor
        titulo="Trocar senha"
        campos={trocando}
        onFechar={() => setTrocando(null)}
        onSalvar={salvarSenha}
      />
    </Screen>
  );
}

/**
 * Ícone de linha de ajuste: neutro. Cor aqui só diria "é um ícone" — e cor
 * tem que dizer alguma coisa (diretriz do dono). A exceção é o perigo (Sair).
 */
function IconeNeutro({ icone, perigo }: { icone: keyof typeof Ionicons.glyphMap; perigo?: boolean }) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  return (
    <View style={styles.iconeNeutro}>
      <Ionicons name={icone} size={19} color={perigo ? colors.danger : colors.onSurfaceVariant} />
    </View>
  );
}

/** Uma linha da lista de ajustes: ícone neutro, título, detalhe à direita. */
function Linha({
  icone,
  titulo,
  detalhe,
  legenda,
  onPress,
  perigo,
}: {
  icone: keyof typeof Ionicons.glyphMap;
  titulo: string;
  detalhe?: string;
  legenda?: string;
  onPress?: () => void;
  perigo?: boolean;
}) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.linha, pressed && { backgroundColor: colors.surfaceHigh }]}
    >
      <IconeNeutro icone={icone} perigo={perigo} />
      <View style={styles.flex}>
        <Txt variant="bodyMedium" color={perigo ? colors.danger : colors.onSurface}>
          {titulo}
        </Txt>
        {legenda ? (
          <Txt variant="caption" color={colors.onSurfaceMuted}>
            {legenda}
          </Txt>
        ) : null}
      </View>
      {detalhe ? (
        <Txt variant="callout" color={colors.onSurfaceVariant}>
          {detalhe}
        </Txt>
      ) : null}
      {!perigo && <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceMuted} />}
    </Pressable>
  );
}

/**
 * "Versão 2.23.0 · Tamanho: 3,2 MB · cerca de 4 s na sua internet", pra
 * decidir se baixa agora ou no Wi-Fi.
 *
 * O tamanho conta só os arquivos que o app ainda não tem (lib/atualizacao.ts).
 * A velocidade é medida na hora, com um pedaço do próprio pacote. Qualquer
 * parte que falhar some da frase em vez de travar a atualização: servidor
 * antigo sem tamanhos, rede que não respondeu à medição.
 */
async function descreverAtualizacao(novo: unknown): Promise<string> {
  const m = novo as {
    launchAsset?: { hash: string; url: string };
    assets?: { hash: string }[];
    extra?: { pacedive?: { versao?: string; bytes?: Record<string, number> } };
  };
  const extra = m.extra?.pacedive;
  const versao = extra?.versao ? `Versão ${extra.versao}\n` : '';
  if (!extra?.bytes || !m.launchAsset) return versao ? `${versao}\n` : '';

  // Só um manifesto de update OTA tem `launchAsset` com hash comparável; o
  // da versão do APK não, e aí o tamanho vira teto ("até X").
  const atual = Updates.manifest as { launchAsset?: { hash?: string }; assets?: { hash?: string }[] };
  const jaTenho = atual.launchAsset?.hash
    ? [atual.launchAsset.hash, ...(atual.assets ?? []).map((a) => a.hash)].filter(
        (h): h is string => typeof h === 'string',
      )
    : [];

  const t = tamanhoDoDownload(
    { launchAsset: m.launchAsset, assets: m.assets ?? [], bytes: extra.bytes },
    jaTenho,
  );
  if (t.bytes <= 0) return versao ? `${versao}\n` : '';

  const medicao = await medirVelocidade(m.launchAsset.url);
  const tamanho = `${t.exato ? '' : 'até '}${formatarBytes(t.bytes)}`;
  const espera = medicao ? `, ${formatarEspera(estimarSegundos(t.bytes, medicao))} na sua internet` : '';
  return `${versao}Tamanho: ${tamanho}${espera}.\n\n`;
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    flex: { flex: 1 },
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
    lista: {
      backgroundColor: colors.surfaceContainer,
      borderRadius: radius.xl,
      paddingVertical: spacing.xs,
      overflow: 'hidden',
    },
    linha: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: touch.min + 12,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    iconeNeutro: {
      width: 36,
      height: 36,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceHigh,
      alignItems: 'center',
      justifyContent: 'center',
    },
    segmentos: {
      flexDirection: 'row',
      padding: 3,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceHigh,
    },
    segmento: {
      paddingHorizontal: spacing.md,
      minHeight: 32,
      justifyContent: 'center',
      borderRadius: radius.pill,
    },
    segmentoAtivo: { backgroundColor: colors.primary },
    creditos: { marginTop: spacing.sm, paddingHorizontal: spacing.lg },
  });

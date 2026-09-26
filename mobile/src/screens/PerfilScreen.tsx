import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Updates from 'expo-updates';
import {
  estimarSegundos,
  formatarBytes,
  formatarEspera,
  tamanhoDoDownload,
} from '../lib/atualizacao';
import { medirVelocidade } from '../data/velocidade';
import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import {
  Banner,
  Button,
  Card,
  Input,
  Loading,
  PersonalizarPerfil,
  Screen,
  SectionLabel,
  Txt,
} from '../components';
import { SecurityLevel } from 'expo-local-authentication';
import {
  comoSeChama,
  definirBiometria,
  estadoBiometria,
  pedirDigital,
  type EstadoBiometria,
} from '../lib/biometria';
import { EditarValor, EscolherLocal, type CampoEdicao } from '../components';
import { paraCampo, paraNumero } from '../lib/numero';
import { useResource } from '../data/useResource';
import {
  definirSalarioMensal,
  getLocal,
  getSettings,
  salvarLocal,
  trocarSenha,
  updateSettings,
} from '../data/api';
import { useAuth } from '../data/AuthContext';
import { MEDIA_ATTRIBUTION } from '../data/exercises';
import { useTema } from '../theme';
import type { Local, Settings } from '../data/types';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { money } from '../lib/date';
import { Alerta as Alert } from '../components';

const EMPTY: Settings = { monthlyBudget: 0, displayName: '', avatarUri: null, accentColor: null, theme: 'claro' };

export function PerfilScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { profile, sair } = useAuth();
  const { atualizar: atualizarAparencia } = useTema();
  const { data, primeiraCarga, error, clearError, reload, setData } = useResource(getSettings, EMPTY);
  const [orcamento, setOrcamento] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const [checando, setChecando] = useState(false);
  const [espelhado, setEspelhado] = useState<string | null>(null);

  // O local dos feriados. `undefined` = o servidor ainda não tem a tabela:
  // a linha some, como a flag do calendário.
  const [local, setLocal] = useState<Local | null | undefined>(undefined);
  const [escolhendoLocal, setEscolhendoLocal] = useState(false);
  useEffect(() => {
    getLocal().then(setLocal).catch(() => setLocal(undefined));
  }, []);

  const [editandoNome, setEditandoNome] = useState<CampoEdicao[] | null>(null);

  async function salvarNome(v: Record<string, string>) {
    const next = await updateSettings({ displayName: v.nome.trim() });
    setData(next);
    // O nome aparece em outras telas (Home): vai pro contexto também.
    atualizarAparencia({ displayName: next.displayName });
    setEditandoNome(null);
  }

  // O campo nasce do que está salvo.
  //
  // Antes eram dois `useState('')` e NADA os preenchia: o nome e o salário
  // iam pro servidor, voltavam em `data` — e os campos continuavam vazios,
  // com o placeholder à mostra. Salvava certo e parecia não ter salvado, que
  // é o pior dos dois mundos.
  //
  // A cópia acontece só quando o valor do SERVIDOR muda (carregou, ou você
  // acabou de salvar). Enquanto você digita, `data` não muda — então isto não
  // atropela o que está sendo escrito.
  const jaCopiado = useRef<number | null>(null);
  useEffect(() => {
    if (jaCopiado.current === data.monthlyBudget) return;
    jaCopiado.current = data.monthlyBudget;
    setOrcamento(data.monthlyBudget > 0 ? paraCampo(data.monthlyBudget) : '');
  }, [data.monthlyBudget]);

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

  async function salvar() {
    // Só o salário: o nome se edita tocando nele, no topo.
    const texto = orcamento.trim();
    const valor = paraNumero(texto);
    if (!texto || !Number.isFinite(valor) || valor < 0) {
      setSalvo(false);
      Alert.alert(
        'Salário inválido',
        texto
          ? `Não consegui ler "${texto}" como um valor. Use algo como 2.500 ou 2500,00.`
          : 'Digite o salário, como 2.500 ou 2500,00.',
      );
      return;
    }
    const patch = { monthlyBudget: valor };

    setSalvando(true);
    try {
      const next = await updateSettings(patch);
      setData(next);
      setSalvo(true);

      // O salário vai DIRETO pro Financeiro, como entrada mensal.
      //
      // Antes ele servia só pra barra de progresso, e a renda tinha que ser
      // lançada de novo na mão, nas entradas — duas verdades sobre o mesmo
      // dinheiro, livres pra discordar. `definirSalarioMensal` é idempotente:
      // atualiza a entrada "Salário" que já existe em vez de somar outra.
      if (patch.monthlyBudget !== undefined) {
        try {
          const entrada = await definirSalarioMensal(patch.monthlyBudget);
          if (entrada) setEspelhado(money(patch.monthlyBudget));
        } catch (e) {
          // O perfil JÁ foi salvo. Falhar aqui não pode desfazer aquilo nem
          // virar "não consegui salvar", que seria mentira.
          Alert.alert(
            'Salvei o perfil, mas não a entrada',
            `O salário não entrou no Financeiro: ${
              e instanceof Error ? e.message : 'erro desconhecido'
            }`,
          );
        }
      }
    } catch (e) {
      setSalvo(false);
      // Falha silenciosa aqui é indistinguível de "não apertei direito".
      Alert.alert('Não consegui salvar', e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setSalvando(false);
    }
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

  const iniciais = (data.displayName || 'Você')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <Screen>
      {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

      <PersonalizarPerfil
        // `data` sozinho, e não misturado com o das aparências.
        //
        // Eram duas cópias das MESMAS settings, e o espalhamento deixava a
        // segunda ganhar — inclusive quando ela ainda estava vazia, que é o
        // estado dela no primeiro desenho da tela. Resultado: o cabeçalho
        // dizia "Você" e a foto sumia, enquanto o nome certo estava logo ali
        // no campo embaixo. Aqui `data` é a cópia que a própria tela buscou, e
        // `onMudar` continua avisando as duas.
        settings={data}
        onTocarNome={() =>
          setEditandoNome([
            { chave: 'nome', rotulo: 'Nome', valor: data.displayName === 'Você' ? '' : data.displayName, placeholder: 'Seu nome' },
          ])
        }
        onMudar={(patch) => {
          // vai pro contexto: a foto e o tema refletem no app inteiro na hora
          atualizarAparencia(patch);
          setData({ ...data, ...patch });
        }}
      />

      <SectionLabel>Ajustes</SectionLabel>
      <Card>
        <Input
          label="Salário mensal (R$)"
          value={orcamento}
          onChangeText={setOrcamento}
          placeholder="2500,00"
          keyboardType="decimal-pad"
          hint={
            espelhado
              ? `Lançado no Financeiro como entrada mensal de ${espelhado}.`
              : 'Entra no Financeiro como entrada mensal e vira a base da barra de progresso.'
          }
        />
        <View style={{ height: spacing.lg }} />
        <Button label={salvo ? 'Salvo' : 'Salvar'} icon={salvo ? 'checkmark' : undefined} loading={salvando} full onPress={salvar} />
        {local !== undefined && (
          <>
            <View style={styles.divisor} />
            <Pressable
              style={styles.statusRow}
              onPress={() => setEscolhendoLocal(true)}
              accessibilityRole="button"
            >
              <Ionicons name="location-outline" size={22} color={colors.onSurfaceVariant} style={styles.icone} />
              <View style={styles.flex}>
                <Txt variant="bodyMedium">{local ? `${local.cidade}, ${local.uf}` : 'Definir local'}</Txt>
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  Local · define os feriados do calendário
                </Txt>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceMuted} />
            </Pressable>
          </>
        )}
      </Card>

      <SectionLabel>Sessão</SectionLabel>
      <Card>
        <View style={styles.statusRow}>
          <Ionicons name="person-circle-outline" size={22} color={colors.onSurfaceVariant} style={styles.icone} />
          <View style={styles.flex}>
            <Txt variant="bodyMedium">{profile?.name ?? '—'}</Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              Perfil ativo
            </Txt>
          </View>
        </View>
        {/* Trava por digital. Só aparece quando o aparelho tem leitor E há
            digital cadastrada: oferecer o que não funciona é pior que não
            oferecer. */}
        {/* Quando não dá pra oferecer, DIZ o motivo. Sumir da tela é
            indistinguível de aparelho sem leitor, e vira bug invisível. */}
        {!bio.indisponivel && bio.temHardware && !bio.cadastrada && (
          <>
            <View style={styles.divisor} />
            <View style={styles.statusRow}>
              <Ionicons name="finger-print-outline" size={22} color={colors.onSurfaceMuted} style={styles.icone} />
              <View style={styles.flex}>
                <Txt variant="bodyMedium">Desbloqueio por digital</Txt>
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  Cadastre uma digital nos ajustes do Android para usar aqui
                </Txt>
              </View>
            </View>
          </>
        )}

        {bio.temHardware && bio.cadastrada && (
          <>
            <View style={styles.divisor} />
            <Pressable
              style={styles.statusRow}
              onPress={alternarBiometria}
              accessibilityRole="switch"
              accessibilityState={{ checked: bio.ativa }}
            >
              <Ionicons name="finger-print-outline" size={22} color={colors.onSurfaceVariant} style={styles.icone} />
              <View style={styles.flex}>
                <Txt variant="bodyMedium">Desbloquear com {metodo}</Txt>
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  {bio.ativa
                    ? `Pede sua ${metodo} ao abrir o app`
                    : 'Hoje o app abre direto, sem pedir nada'}
                </Txt>
              </View>
              <Switch
                value={bio.ativa}
                onValueChange={alternarBiometria}
                trackColor={{ false: colors.surfaceHighest, true: colors.primaryContainer }}
                thumbColor={bio.ativa ? colors.primary : colors.outline}
              />
            </Pressable>

          </>
        )}

        <View style={styles.divisor} />
        <Pressable
          style={styles.statusRow}
          onPress={abrirTrocaDeSenha}
          accessibilityRole="button"
        >
          <Ionicons name="key-outline" size={22} color={colors.onSurfaceVariant} style={styles.icone} />
          <View style={styles.flex}>
            <Txt variant="bodyMedium">Trocar senha</Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              Desconecta os outros aparelhos
            </Txt>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceMuted} />
        </Pressable>

        <View style={{ height: spacing.lg }} />
        <Button label="Sair" icon="log-out-outline" variant="danger" full onPress={sair} />
      </Card>

      <SectionLabel>Aplicativo</SectionLabel>
      <Card>
        {/* Sem número de versão: é informação de quem desenvolve, não de quem
            usa. O que interessa é a ação — e ela diz por si se havia algo novo. */}
        <Button
          label="Buscar atualização"
          icon="cloud-download-outline"
          variant="secondary"
          loading={checando}
          full
          onPress={checarAtualizacao}
        />
      </Card>

      <EditarValor
        // Remonta a cada abertura: o campo nasce preenchido com o nome atual.
        key={editandoNome ? 'nome' : 'fechado'}
        titulo="Seu nome"
        campos={editandoNome}
        onFechar={() => setEditandoNome(null)}
        onSalvar={salvarNome}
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

      <SectionLabel>Créditos</SectionLabel>
      <Card>
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          Animações dos exercícios: {MEDIA_ATTRIBUTION}. A licença do banco de
          exercícios exige esse crédito, então ele vive aqui em vez de aparecer
          em toda tela de treino.
        </Txt>
      </Card>

    </Screen>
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
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divisor: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.outlineVariant,
    marginVertical: spacing.lg,
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  // Largura fixa alinha os textos entre linhas, mesmo com ícones de desenhos
  // diferentes. É a mesma medida da aba Mais, pras duas telas lerem igual.
  icone: { width: 26, textAlign: 'center' },
});

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Application from 'expo-application';
import { VERSAO } from '../versao';
import * as Updates from 'expo-updates';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import {
  Banner,
  Button,
  Card,
  IconBadge,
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
  diagnostico,
  estadoBiometria,
  pedirDigital,
  type EstadoBiometria,
} from '../lib/biometria';
import { EditarValor, type CampoEdicao } from '../components';
import { paraCampo, paraNumero } from '../lib/numero';
import { useResource } from '../data/useResource';
import {
  apiIsConfigured,
  definirSalarioMensal,
  getAppVersion,
  getSettings,
  trocarSenha,
  updateSettings,
} from '../data/api';
import { useAuth } from '../data/AuthContext';
import { MEDIA_ATTRIBUTION } from '../data/exercises';
import { useTema } from '../theme';
import type { Settings } from '../data/types';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { money } from '../lib/date';
import { Alerta as Alert } from '../components';

const EMPTY: Settings = { monthlyBudget: 0, displayName: '', avatarUri: null, accentColor: null, theme: 'escuro' };

export function PerfilScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { profile, sair } = useAuth();
  const { settings: aparencia, atualizar: atualizarAparencia } = useTema();
  const { data, primeiraCarga, error, clearError, reload, setData } = useResource(getSettings, EMPTY);
  const [nome, setNome] = useState('');
  const [orcamento, setOrcamento] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const [checando, setChecando] = useState(false);
  const [espelhado, setEspelhado] = useState<string | null>(null);

  // Os campos nascem do que está salvo.
  //
  // Antes eram dois `useState('')` e NADA os preenchia: o nome e o salário
  // iam pro servidor, voltavam em `data` — e os campos continuavam vazios,
  // com o placeholder à mostra. Salvava certo e parecia não ter salvado, que
  // é o pior dos dois mundos.
  //
  // A cópia acontece só quando o valor do SERVIDOR muda (carregou, ou você
  // acabou de salvar). Enquanto você digita, `data` não muda — então isto não
  // atropela o que está sendo escrito.
  const doServidor = `${data.displayName} de ${data.monthlyBudget}`;
  const jaCopiado = useRef<string | null>(null);
  useEffect(() => {
    if (jaCopiado.current === doServidor) return;
    jaCopiado.current = doServidor;
    setNome(data.displayName ?? '');
    setOrcamento(data.monthlyBudget > 0 ? paraCampo(data.monthlyBudget) : '');
  }, [doServidor, data.displayName, data.monthlyBudget]);

  // A versão que interessa é a do JAVASCRIPT em execução, não a do APK.
  //
  // `nativeApplicationVersion` é o que está gravado no pacote instalado e não
  // muda com atualização OTA — por isso o app seguia dizendo 1.5.0 depois de
  // atualizar. `VERSAO` é gravada no bundle na hora de publicar, então
  // acompanha. A versão nativa continua visível, porque é ela que diz quando
  // um APK novo é realmente necessário.
  const instalada = VERSAO;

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
  const [testando, setTestando] = useState(false);

  async function testarDigital() {
    setTestando(true);
    try {
      const r = await pedirDigital(`Teste: confirme sua ${metodo}`);
      const relatorio = await diagnostico();
      if (r.ok) {
        Alert.alert('Funcionou', `O leitor respondeu certo.

${relatorio}`);
      } else if (r.cancelado) {
        Alert.alert('Você fechou o pedido', `Nada foi alterado.

${relatorio}`);
      } else {
        Alert.alert(
          'Não funcionou',
          `${r.erro}${r.codigo ? `

código: ${r.codigo}` : ''}

${relatorio}`,
        );
      }
    } finally {
      setTestando(false);
    }
  }

  const nativa = Application.nativeApplicationVersion ?? '?';

  async function salvar() {
    // Nome e orçamento deixam de ser tudo-ou-nada.
    //
    // Antes, um orçamento em branco ou mal formatado abortava a função inteira
    // — e o NOME não era salvo junto, sem mensagem nenhuma. Você mudava as duas
    // coisas, tocava em Salvar, e nada acontecia.
    const patch: { displayName: string; monthlyBudget?: number } = {
      displayName: nome.trim() || 'Você',
    };

    const texto = orcamento.trim();
    if (texto) {
      const valor = paraNumero(texto);
      if (!Number.isFinite(valor) || valor < 0) {
        setSalvo(false);
        Alert.alert(
          'Orçamento inválido',
          `Não consegui ler "${texto}" como um valor. Use algo como 2.500 ou 2500,00.`,
        );
        return;
      }
      patch.monthlyBudget = valor;
    }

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
    setChecando(true);
    try {
      if (__DEV__) {
        Alert.alert('Modo desenvolvimento', 'Updates OTA só funcionam no APK instalado.');
        return;
      }

      const r = await Updates.checkForUpdateAsync();
      if (!r.isAvailable) {
        Alert.alert('Tudo em dia', `Você já está na versão mais recente (${instalada}).`);
        return;
      }

      Alert.alert('Atualização disponível', 'Baixar agora? O app reinicia ao terminar.', [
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
        settings={{ ...data, ...aparencia }}
        onMudar={(patch) => {
          // vai pro contexto: a foto e o tema refletem no app inteiro na hora
          atualizarAparencia(patch);
          setData({ ...data, ...patch });
        }}
      />

      <SectionLabel>Ajustes</SectionLabel>
      <Card>
        <Input label="Nome de exibição" value={nome} onChangeText={setNome} placeholder="Seu nome" />
        <View style={{ height: spacing.lg }} />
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
      </Card>

      <SectionLabel>Sessão</SectionLabel>
      <Card>
        <View style={styles.statusRow}>
          <IconBadge icon="person-circle-outline" color={colors.primary} size={36} />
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
              <IconBadge icon="finger-print" color={colors.onSurfaceMuted} size={36} />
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
              <IconBadge icon="finger-print" color={colors.blue} size={36} />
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

            {/* Testar aqui, com o app aberto, em vez de descobrir no próximo
                boot — que é o momento em que dar errado tranca você do lado de
                fora. Mostra o código cru quando falha: "não aconteceu nada"
                não dá pra investigar, "o leitor recusou (lockout)" dá. */}
            <Pressable
              style={styles.statusRow}
              onPress={testarDigital}
              accessibilityRole="button"
              accessibilityLabel={`Testar desbloqueio por ${metodo}`}
            >
              <IconBadge icon="flask-outline" color={colors.onSurfaceMuted} size={36} />
              <View style={styles.flex}>
                <Txt variant="bodyMedium">Testar {metodo}</Txt>
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  {testando ? 'Pedindo…' : 'Confere se o leitor responde neste aparelho'}
                </Txt>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceMuted} />
            </Pressable>
          </>
        )}

        <View style={styles.divisor} />
        <Pressable
          style={styles.statusRow}
          onPress={abrirTrocaDeSenha}
          accessibilityRole="button"
        >
          <IconBadge icon="key-outline" color={colors.orange} size={36} />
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
        <View style={styles.statusRow}>
          <IconBadge icon="phone-portrait-outline" color={colors.violet} size={36} />
          <View style={styles.flex}>
            <Txt variant="bodyMedium">Versão {instalada}</Txt>
            {nativa !== instalada && (
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                pacote instalado {nativa}
              </Txt>
            )}
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              Atualiza dentro do app, sem baixar APK
            </Txt>
          </View>
        </View>
        <View style={{ height: spacing.lg }} />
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

      <SectionLabel>Conexão</SectionLabel>
      <Card>
        <View style={styles.statusRow}>
          <IconBadge
            icon={apiIsConfigured ? 'cloud-done-outline' : 'cloud-offline-outline'}
            color={apiIsConfigured ? colors.green : colors.warning}
            size={36}
          />
          <View style={styles.flex}>
            <Txt variant="bodyMedium">{apiIsConfigured ? 'Conectado à API' : 'Modo offline'}</Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              {apiIsConfigured
                ? process.env.EXPO_PUBLIC_API_URL
                : 'Preencha EXPO_PUBLIC_API_URL e EXPO_PUBLIC_API_KEY no mobile/.env e reinicie o Expo.'}
            </Txt>
          </View>
        </View>
      </Card>
    </Screen>
  );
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
});

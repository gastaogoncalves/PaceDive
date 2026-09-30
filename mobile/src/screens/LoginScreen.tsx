import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Banner, Button, Card, ForcaDaSenha, FundoAnimado, Input, Loading, Marca, Txt } from '../components';
import { explicarProblema, problemaDaSenha } from '../lib/senha';
import { useAuth } from '../data/AuthContext';
import { algumPerfilExiste, apiIsConfigured } from '../data/api';
import { esquecerMotivo, lembrarUltimoPerfil, porQuePediuSenha } from '../data/session';
import { googleConfigurado } from '../lib/google';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Sem nenhum perfil cadastrado, a tela já abre em modo "criar" — não faz
// sentido pedir login antes de existir alguém pra logar.
export function LoginScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { entrar, criar, entrarComGoogle } = useAuth();
  const [comGoogle, setComGoogle] = useState(false);
  const [pronto, setPronto] = useState(false);
  const [existePerfil, setExistePerfil] = useState(true);
  const [criando, setCriando] = useState(false);
  const [nome, setNome] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  // Motivo de ter caído aqui, quando havia sessão guardada e ela não abriu.
  const [motivo, setMotivo] = useState<string | null>(() => porQuePediuSenha());

  async function entrarPeloGoogle() {
    setErro(null);
    setComGoogle(true);
    try {
      await entrarComGoogle();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui entrar com o Google.');
    } finally {
      setComGoogle(false);
    }
  }
  const [enviando, setEnviando] = useState(false);

  // Pergunta só se JÁ EXISTE algum perfil — nunca quais. O nome de quem usa
  // este aparelho fica guardado localmente e é sugerido no campo; ele nunca
  // volta do servidor pra quem ainda não entrou.
  useEffect(() => {
    lembrarUltimoPerfil().then((ultimo) => {
      if (ultimo) setNome(ultimo);
    });

    algumPerfilExiste()
      .then((existe) => {
        setExistePerfil(existe);
        setCriando(!existe);
        setPronto(true);
      })
      .catch(() => setPronto(true));
  }, []);

  const enviar = useCallback(async () => {
    if (!nome.trim() || !senha) {
      setErro('Preencha nome e senha.');
      return;
    }
    // Criando: confere as regras da senha AQUI, antes de mandar (a linha
    // vermelha embaixo do campo já avisa enquanto digita).
    if (criando) {
      const p = problemaDaSenha(senha, nome);
      if (p) {
        setErro(explicarProblema(p, nome));
        return;
      }
    }
    setEnviando(true);
    setErro(null);
    try {
      if (criando) await criar(nome.trim(), senha);
      else await entrar(nome.trim(), senha);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui entrar.');
      // Senha errada no login: limpa pra digitar de novo. Criando, mantém —
      // apagar a senha nova por um problema do nome só dava retrabalho.
      if (!criando) setSenha('');
    } finally {
      setEnviando(false);
    }
  }, [nome, senha, criando, criar, entrar]);

  if (!pronto) {
    return (
      <SafeAreaView style={styles.safe}>
        <Loading />
      </SafeAreaView>
    );
  }

  const primeiroAcesso = !existePerfil;

  // Entrar e criar são a mesma tela: muda o botão e a frase. Antes o modo
  // "criar" só existia enquanto o banco não tinha perfil nenhum, então quem
  // chegava depois do primeiro não tinha como se registrar.
  const alternarModo = () => {
    setCriando((v) => !v);
    setSenha('');
    setErro(null);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <FundoAnimado />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Em ScrollView o campo sempre sobe acima do teclado, e o conteúdo
            continua alcançável mesmo em tela pequena com o teclado aberto. */}
        <ScrollView
          contentContainerStyle={styles.wrap}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.marca}>
            <Marca size={64} />
            <Txt variant="display" center style={{ marginTop: spacing.lg }}>
              PaceDive
            </Txt>
            <Txt variant="callout" color={colors.onSurfaceVariant} center>
              {criando ? 'Crie seu perfil pra começar' : 'Entre pra continuar'}
            </Txt>
          </View>

          {!apiIsConfigured && (
            <Banner
              tone="warning"
              message="Sem API configurada — perfis não funcionam offline."
            />
          )}
          {motivo && (
            <Banner
              tone="warning"
              message={motivo}
              onDismiss={() => {
                esquecerMotivo();
                setMotivo(null);
              }}
            />
          )}
          {erro && <Banner tone="danger" message={erro} onDismiss={() => setErro(null)} />}

          <Card style={styles.cartao}>
            <Input
              label="Perfil"
              placeholder="Seu nome"
              value={nome}
              onChangeText={setNome}
              autoCapitalize="words"
              autoCorrect={false}
            />
            <View style={{ height: spacing.lg }} />

            <Input
              label="Senha"
              placeholder={criando ? 'Mínimo 8 caracteres' : '••••••'}
              value={senha}
              onChangeText={setSenha}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="off"
              onSubmitEditing={enviar}
              returnKeyType="go"
            />
            {criando && <ForcaDaSenha senha={senha} nome={nome} espaco={spacing.xl} />}

            <View style={{ height: spacing.xl }} />
            <Button
              label={criando ? 'Criar e entrar' : 'Entrar'}
              loading={enviando}
              full
              onPress={enviar}
            />

            {/* No primeiro acesso não há o que entrar: só o criar faz sentido. */}
            {!primeiroAcesso && (
              <Button
                label={criando ? 'Já tenho perfil — entrar' : 'Não tem perfil? Criar um'}
                variant="ghost"
                full
                onPress={alternarModo}
              />
            )}

            {/* Só aparece quando o app foi compilado com o client ID: botão
                que erra sempre é pior que botão que não existe. */}
            {googleConfigurado && (
              <>
                <View style={styles.separador}>
                  <View style={styles.risco} />
                  <Txt variant="caption" color={colors.onSurfaceMuted}>
                    ou
                  </Txt>
                  <View style={styles.risco} />
                </View>
                <Button
                  label="Entrar com Google"
                  icon="logo-google"
                  variant="secondary"
                  full
                  loading={comGoogle}
                  onPress={entrarPeloGoogle}
                />
              </>
            )}
          </Card>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    separador: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      marginVertical: spacing.lg,
    },
    risco: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant },
  safe: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1 },
  wrap: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.lg },
  marca: { alignItems: 'center', marginBottom: spacing.lg },
  cartao: { backgroundColor: colors.surfaceContainer },
});

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Banner, Button, Card, FundoAnimado, Input, Loading, Marca, Txt } from '../components';
import { useAuth } from '../data/AuthContext';
import { apiIsConfigured, getProfiles } from '../data/api';
import { googleConfigurado } from '../lib/google';
import type { Profile } from '../data/types';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Sem nenhum perfil cadastrado, a tela já abre em modo "criar" — não faz
// sentido pedir login antes de existir alguém pra logar.
export function LoginScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { entrar, criar, entrarComGoogle } = useAuth();
  const [comGoogle, setComGoogle] = useState(false);
  const [perfis, setPerfis] = useState<Profile[] | null>(null);
  const [criando, setCriando] = useState(false);
  const [nome, setNome] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);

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

  useEffect(() => {
    getProfiles()
      .then((p) => {
        setPerfis(p);
        if (p.length === 0) setCriando(true);
        else if (p.length === 1) setNome(p[0].name);
      })
      .catch(() => setPerfis([]));
  }, []);

  const enviar = useCallback(async () => {
    if (!nome.trim() || !senha) {
      setErro('Preencha nome e senha.');
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      if (criando) await criar(nome.trim(), senha);
      else await entrar(nome.trim(), senha);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui entrar.');
      setSenha('');
    } finally {
      setEnviando(false);
    }
  }, [nome, senha, criando, criar, entrar]);

  if (perfis === null) {
    return (
      <SafeAreaView style={styles.safe}>
        <Loading />
      </SafeAreaView>
    );
  }

  const primeiroAcesso = perfis.length === 0;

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
              Rotina
            </Txt>
            <Txt variant="callout" color={colors.onSurfaceVariant} center>
              {primeiroAcesso
                ? 'Crie seu perfil pra começar'
                : criando
                  ? 'Novo perfil'
                  : 'Entre pra continuar'}
            </Txt>
          </View>

          {!apiIsConfigured && (
            <Banner
              tone="warning"
              message="Sem API configurada — perfis não funcionam offline."
            />
          )}
          {erro && <Banner tone="danger" message={erro} onDismiss={() => setErro(null)} />}

          <Card style={styles.cartao}>
            {/* Com poucos perfis, mostrar os nomes é mais rápido que digitar */}
            {!criando && perfis.length > 1 && (
              <View style={styles.perfis}>
                {perfis.map((p) => (
                  <Pressable
                    key={p.id}
                    onPress={() => setNome(p.name)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: nome === p.name }}
                    accessibilityLabel={`Perfil ${p.name}`}
                    style={[styles.perfil, nome === p.name && styles.perfilOn]}
                  >
                    <Txt
                      variant="bodyMedium"
                      color={nome === p.name ? colors.onPrimaryContainer : colors.onSurfaceVariant}
                    >
                      {p.name}
                    </Txt>
                  </Pressable>
                ))}
              </View>
            )}

            {(criando || perfis.length <= 1) && (
              <>
                <Input
                  label="Perfil"
                  placeholder="Seu nome"
                  value={nome}
                  onChangeText={setNome}
                  autoCapitalize="words"
                  autoCorrect={false}
                />
                <View style={{ height: spacing.lg }} />
              </>
            )}

            <Input
              label="Senha"
              placeholder={criando ? 'Mínimo 4 caracteres' : '••••••'}
              value={senha}
              onChangeText={setSenha}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="off"
              onSubmitEditing={enviar}
              returnKeyType="go"
            />

            <View style={{ height: spacing.xl }} />
            <Button
              label={criando ? 'Criar e entrar' : 'Entrar'}
              loading={enviando}
              full
              onPress={enviar}
            />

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

          {!primeiroAcesso && (
            <Pressable
              onPress={() => {
                setCriando((c) => !c);
                setErro(null);
                setSenha('');
                if (!criando) setNome('');
              }}
              hitSlop={12}
              accessibilityRole="button"
            >
              <Txt variant="caption" color={colors.primary} center>
                {criando ? 'Já tenho perfil — entrar' : 'Criar outro perfil'}
              </Txt>
            </Pressable>
          )}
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
  perfis: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  perfil: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceHigh,
  },
  perfilOn: { backgroundColor: colors.primaryContainer },
  cartao: { backgroundColor: colors.surfaceContainer },
});

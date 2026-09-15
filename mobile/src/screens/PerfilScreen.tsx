import React, { useEffect, useState } from 'react';
import { Alert, Linking } from 'react-native';
import * as Application from 'expo-application';
import { StyleSheet, View } from 'react-native';
import {
  Banner,
  Button,
  Card,
  IconBadge,
  Input,
  Loading,
  Screen,
  SectionLabel,
  Txt,
} from '../components';
import { useResource } from '../data/useResource';
import { apiIsConfigured, getAppVersion, getSettings, updateSettings } from '../data/api';
import { useAuth } from '../data/AuthContext';
import type { Settings } from '../data/types';
import { colors, radius, spacing } from '../theme';
import { money } from '../lib/date';

const EMPTY: Settings = { monthlyBudget: 0, displayName: '' };

export function PerfilScreen() {
  const { profile, sair } = useAuth();
  const { data, loading, error, clearError, reload, setData } = useResource(getSettings, EMPTY);
  const [nome, setNome] = useState('');
  const [orcamento, setOrcamento] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const [checando, setChecando] = useState(false);

  const instalada = Application.nativeApplicationVersion ?? '?';

  // Compara a versão instalada com a publicada e só oferece o download quando
  // há algo novo — em vez de você ter que conferir o GitHub na mão.
  async function checarAtualizacao() {
    setChecando(true);
    try {
      const { version, url, notes } = await getAppVersion();
      if (version === instalada) {
        Alert.alert('Tudo em dia', `Você já está na versão ${instalada}.`);
        return;
      }
      Alert.alert(
        `Versão ${version} disponível`,
        `${notes}

Você tem a ${instalada}.`,
        [
          { text: 'Agora não', style: 'cancel' },
          { text: 'Baixar', onPress: () => Linking.openURL(url) },
        ],
      );
    } catch (e) {
      Alert.alert('Não consegui checar', e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setChecando(false);
    }
  }

  useEffect(() => {
    setNome(data.displayName);
    setOrcamento(data.monthlyBudget ? String(data.monthlyBudget).replace('.', ',') : '');
  }, [data]);

  async function salvar() {
    const monthlyBudget = parseFloat(orcamento.replace(/\./g, '').replace(',', '.'));
    if (!Number.isFinite(monthlyBudget) || monthlyBudget < 0) {
      setSalvo(false);
      return;
    }
    setSalvando(true);
    try {
      const next = await updateSettings({ displayName: nome.trim() || 'Você', monthlyBudget });
      setData(next);
      setSalvo(true);
    } catch {
      setSalvo(false);
    } finally {
      setSalvando(false);
    }
  }

  if (loading) return <Screen><Loading /></Screen>;

  const iniciais = (data.displayName || 'Você')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <Screen>
      {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

      <Card>
        <View style={styles.head}>
          <View style={styles.avatar}>
            <Txt variant="title" color={colors.onPrimary}>
              {iniciais}
            </Txt>
          </View>
          <View style={styles.flex}>
            <Txt variant="heading">{data.displayName || 'Você'}</Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              Orçamento de {money(data.monthlyBudget)} por mês
            </Txt>
          </View>
        </View>
      </Card>

      <SectionLabel>Ajustes</SectionLabel>
      <Card>
        <Input label="Nome de exibição" value={nome} onChangeText={setNome} placeholder="Seu nome" />
        <View style={{ height: spacing.lg }} />
        <Input
          label="Orçamento mensal (R$)"
          value={orcamento}
          onChangeText={setOrcamento}
          placeholder="2500,00"
          keyboardType="decimal-pad"
          hint="Usado na barra de progresso do Financeiro e da tela Hoje."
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
        <View style={{ height: spacing.lg }} />
        <Button label="Sair" icon="log-out-outline" variant="danger" full onPress={sair} />
      </Card>

      <SectionLabel>Aplicativo</SectionLabel>
      <Card>
        <View style={styles.statusRow}>
          <IconBadge icon="phone-portrait-outline" color={colors.violet} size={36} />
          <View style={styles.flex}>
            <Txt variant="bodyMedium">Versão {instalada}</Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              Toque pra ver se saiu versão nova
            </Txt>
          </View>
        </View>
        <View style={{ height: spacing.lg }} />
        <Button
          label="Verificar atualização"
          icon="cloud-download-outline"
          variant="secondary"
          loading={checando}
          full
          onPress={checarAtualizacao}
        />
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

const styles = StyleSheet.create({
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
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});

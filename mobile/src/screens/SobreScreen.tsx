import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import * as Updates from 'expo-updates';
import {
  estimarSegundos,
  formatarBytes,
  formatarEspera,
  tamanhoDoDownload,
} from '../lib/atualizacao';
import { medirVelocidade } from '../data/velocidade';
import { ListaDeAjustes, LinhaDeAjuste, Screen, SectionLabel, Txt } from '../components';
import { MEDIA_ATTRIBUTION } from '../data/exercises';
import { VERSAO } from '../versao';
import { spacing, useCores } from '../theme';
import { Alerta as Alert } from '../components';

// Perfil → Sobre: a versão, buscar atualização e os créditos.
export function SobreScreen() {
  const colors = useCores();
  const [checando, setChecando] = useState(false);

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

  return (
    <Screen>
      <SectionLabel>Aplicativo</SectionLabel>
      <ListaDeAjustes>
        <LinhaDeAjuste icone="information-circle-outline" titulo="Versão" detalhe={VERSAO} />
        <LinhaDeAjuste
          icone="cloud-download-outline"
          titulo={checando ? 'Procurando…' : 'Buscar atualização'}
          legenda="Baixa só o que mudou, sem reinstalar"
          onPress={checando ? undefined : checarAtualizacao}
        />
      </ListaDeAjustes>

      <SectionLabel>Créditos</SectionLabel>
      <View style={styles.creditos}>
        <Txt variant="body" color={colors.onSurfaceVariant}>
          Animações dos exercícios: {MEDIA_ATTRIBUTION}.
        </Txt>
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          A licença do banco de exercícios pede esse crédito.
        </Txt>
      </View>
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

const styles = StyleSheet.create({
  creditos: { gap: spacing.xs, paddingHorizontal: spacing.xs },
});

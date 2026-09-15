import React, { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Banner, Button, Card, Screen, SectionLabel, Txt } from '../components';
import { extrairChave, type ChaveNFCe } from '../lib/nfce';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Leitor do QR da nota fiscal.
//
// A câmera lê o QR direto — sem foto intermediária. Isso importa: tentei
// decodificar a foto de um cupom e não deu, porque papel térmico fotografado
// tem curvatura, brilho e ruído. Lendo ao vivo, o decodificador recebe dezenas
// de quadros por segundo e aproveita o melhor deles.
export function LeitorNotaScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);

  const [permissao, pedirPermissao] = useCameraPermissions();
  const [lendo, setLendo] = useState(true);
  const [chave, setChave] = useState<ChaveNFCe | null>(null);
  const [bruto, setBruto] = useState<string | null>(null);

  function aoLer(conteudo: string) {
    if (!lendo) return; // a câmera dispara várias vezes com o mesmo código
    setLendo(false);

    const lida = extrairChave(conteudo);
    if (!lida) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      Alert.alert(
        'Não é uma nota fiscal',
        'Esse QR não tem uma chave de acesso válida. Aponte para o QR do cupom.',
        [{ text: 'Tentar de novo', onPress: () => setLendo(true) }],
      );
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setChave(lida);
    setBruto(conteudo);
  }

  if (!permissao) return <Screen><Txt>Verificando a câmera…</Txt></Screen>;

  if (!permissao.granted) {
    return (
      <Screen>
        <Card>
          <Txt variant="heading">Preciso da câmera</Txt>
          <Txt variant="callout" color={colors.onSurfaceVariant} style={{ marginVertical: spacing.md }}>
            É só pra ler o QR do cupom. Nenhuma foto é salva nem enviada — o app
            lê o código e usa só a chave de acesso.
          </Txt>
          <Button label="Permitir câmera" full onPress={pedirPermissao} />
        </Card>
      </Screen>
    );
  }

  if (chave) {
    return (
      <Screen>
        <Banner
          tone="info"
          message="Chave lida. A leitura dos itens ainda está sendo construída."
        />

        <SectionLabel>Nota reconhecida</SectionLabel>
        <Card>
          {[
            ['Estado', chave.uf],
            ['Competência', `${String(chave.mes).padStart(2, '0')}/${chave.ano}`],
            ['Série', String(chave.serie)],
            ['Número', String(chave.numero)],
            ['CNPJ', chave.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')],
          ].map(([r, v]) => (
            <View key={r} style={styles.linha}>
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                {r}
              </Txt>
              <Txt variant="bodyMedium">{v}</Txt>
            </View>
          ))}
        </Card>

        <SectionLabel>Chave de acesso</SectionLabel>
        <Card>
          <Txt variant="caption" color={colors.onSurfaceVariant} style={styles.chave}>
            {chave.chave.replace(/(\d{4})/g, '$1 ').trim()}
          </Txt>
        </Card>

        <Button label="Ler outra" icon="scan" variant="secondary" full onPress={() => {
          setChave(null);
          setBruto(null);
          setLendo(true);
        }} />

        {/* Mostra o conteúdo cru do QR: é o que eu preciso ver pra escrever o
            parser dos itens contra o formato real da SEFAZ. */}
        {bruto && (
          <>
            <SectionLabel>Conteúdo do QR</SectionLabel>
            <Card>
              <Txt variant="caption" color={colors.onSurfaceMuted} selectable>
                {bruto}
              </Txt>
            </Card>
          </>
        )}
      </Screen>
    );
  }

  return (
    <View style={styles.cheio}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={lendo ? (e) => aoLer(e.data) : undefined}
      />

      {/* Moldura: mira onde encostar o QR */}
      <View style={styles.sobreposicao} pointerEvents="none">
        <View style={styles.moldura} />
        <Txt variant="callout" color="#FFFFFF" center style={styles.dica}>
          Aponte para o QR do cupom
        </Txt>
      </View>
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    cheio: { flex: 1, backgroundColor: '#000' },
    sobreposicao: {
      position: 'absolute',
      top: 0, left: 0, right: 0, bottom: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    moldura: {
      width: 240,
      height: 240,
      borderRadius: radius.xl,
      borderWidth: 3,
      borderColor: colors.primary,
      backgroundColor: 'transparent',
    },
    dica: { marginTop: spacing.xl, textShadowColor: '#000', textShadowRadius: 6 },
    linha: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.sm,
    },
    chave: { fontVariant: ['tabular-nums'], lineHeight: 20 },
  });

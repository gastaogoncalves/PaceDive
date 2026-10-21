import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Banner, Button, Card, Input, Loading, Screen, SectionLabel, Txt } from '../components';
import { chaveValida, extrairChave, urlConsulta } from '../lib/nfce';
import { consultarNota, salvarCompra } from '../data/api';
import type { InsightPreco, ItemNota, NotaFiscal } from '../data/types';
import { money } from '../lib/date';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { Alerta as Alert } from '../components';

// Leitor do QR da nota fiscal.
//
// A câmera lê o QR direto — sem foto intermediária. Isso importa: tentei
// decodificar a foto de um cupom e não deu, porque papel térmico fotografado
// tem curvatura, brilho e ruído. Lendo ao vivo, o decodificador recebe dezenas
// de quadros por segundo e aproveita o melhor deles.
//
// O QR não carrega os itens: ele traz a chave de acesso e uma assinatura. Quem
// tem a lista é a SEFAZ, e quem consulta é o servidor.
type Fase = 'lendo' | 'consultando' | 'revisando' | 'salvo';

// No navegador, a câmera só lê QR onde existe o `BarcodeDetector` — e o
// Safari do iPhone não tem. Lá o caminho é o leitor da própria Câmera do
// iPhone: ele reconhece o QR e deixa copiar o link, que é colado aqui.
const semLeitorNoNavegador =
  Platform.OS === 'web' && !('BarcodeDetector' in globalThis);

/** '2025-09-04' -> '04/09/2025' */
const dataBR = (iso: string | null) =>
  iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '';

export function LeitorNotaScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);

  const insets = useSafeAreaInsets();
  const [permissao, pedirPermissao] = useCameraPermissions();
  const [fase, setFase] = useState<Fase>('lendo');
  const [nota, setNota] = useState<NotaFiscal | null>(null);
  const [insights, setInsights] = useState<InsightPreco[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [lancado, setLancado] = useState<number | null>(null);
  const [dataLancada, setDataLancada] = useState<string | null>(null);
  // QR borrado (papel térmico) a câmera não lê: a chave impressa embaixo dele
  // é digitada à mão (2.66.3, cupom do Pão de Açúcar do dono).
  const [digitando, setDigitando] = useState(false);

  function recomecar() {
    setNota(null);
    setInsights([]);
    setErro(null);
    setLancado(null);
    setDataLancada(null);
    setDigitando(false);
    setFase('lendo');
  }

  async function aoLer(conteudo: string) {
    if (fase !== 'lendo') return; // a câmera dispara várias vezes com o mesmo código

    const lida = extrairChave(conteudo);
    if (!lida) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      Alert.alert(
        'Não é uma nota fiscal',
        'Esse QR não tem uma chave de acesso válida. Aponte para o QR do cupom.',
      );
      return;
    }
    const url = urlConsulta(conteudo, lida);
    if (!url) {
      Alert.alert('Leia pelo QR', 'Essa nota só pode ser consultada pelo QR do cupom.');
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setFase('consultando');
    try {
      const resposta = await consultarNota(url);
      setNota(resposta);
      setInsights(resposta.insights ?? []);
      setFase('revisando');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui consultar a nota.');
      setFase('revisando');
    }
  }

  /**
   * Cupom antigo cai no mês da emissão, que pode ser um mês que você não abre
   * mais — foi o que aconteceu com uma nota de 2025 lida em 2026: o gasto
   * entrou certinho e ficou invisível. Então a data vira escolha, e só quando
   * ela realmente diverge do mês corrente.
   */
  function guardar() {
    if (!nota) return;
    const emissao = nota.dataEmissao;
    const hoje = new Date().toISOString().slice(0, 10);

    if (emissao && emissao.slice(0, 7) !== hoje.slice(0, 7)) {
      Alert.alert(
        'Nota de outro mês',
        `Esta nota é de ${dataBR(emissao)}. Em que data devo lançar o gasto?`,
        [
          { text: `Na data da nota`, onPress: () => enviar(emissao) },
          { text: `Hoje (${dataBR(hoje)})`, onPress: () => enviar(hoje) },
          { text: 'Cancelar', style: 'cancel' },
        ],
      );
      return;
    }
    enviar(emissao ?? hoje);
  }

  async function enviar(date: string) {
    if (!nota) return;
    setFase('consultando');
    try {
      const { insights: novos, gasto, repetida } = await salvarCompra(nota, date);
      setInsights(repetida ? [] : novos);
      setLancado(gasto ? Number(gasto.amount) : null);
      setDataLancada(gasto?.date ?? date);
      setFase('salvo');
      if (repetida) {
        Alert.alert(
          'Nota já registrada',
          'Esta nota fiscal já consta no seu histórico. Nenhum lançamento foi duplicado.',
        );
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui guardar a compra.');
      setFase('revisando');
    }
  }

  if (semLeitorNoNavegador && fase === 'lendo') {
    return <LeituraPorLink onLer={aoLer} />;
  }

  if (digitando && fase === 'lendo') {
    return <LeituraPorChave onLer={aoLer} onVoltar={() => setDigitando(false)} />;
  }

  if (!permissao) {
    return (
      <Screen>
        <Txt>Verificando a câmera…</Txt>
      </Screen>
    );
  }

  if (!permissao.granted) {
    return (
      <Screen>
        <Card>
          <Txt variant="heading">Preciso da câmera</Txt>
          <Txt variant="callout" color={colors.onSurfaceVariant} style={styles.explicacao}>
            É só pra ler o QR do cupom. Nenhuma foto é salva nem enviada — o app
            lê o código e usa só a chave de acesso.
          </Txt>
          <Button label="Permitir câmera" full onPress={pedirPermissao} />
        </Card>
      </Screen>
    );
  }

  if (fase === 'consultando') {
    return (
      <Screen>
        <Loading />
        <Txt variant="callout" color={colors.onSurfaceVariant} center style={styles.explicacao}>
          Consultando na Receita…
        </Txt>
      </Screen>
    );
  }

  if (fase === 'revisando' || fase === 'salvo') {
    const cores = COR_INSIGHT(colors);
    return (
      <Screen>
        {erro && <Banner tone="danger" message={erro} />}

        {insights.length > 0 && (
          <>
            {/* No máximo 5 de cada lado, escolhidos pelo peso em reais: uma nota
                de mercado tem 100 linhas, e avisar sobre todas é não avisar. */}
            <SectionLabel>O que mais mudou de preço</SectionLabel>
            {insights.map((i, n) => (
              <Card key={`${i.descricao}-${n}`} style={styles.insight}>
                <Ionicons
                  name={ICONE_INSIGHT[i.tipo]}
                  size={20}
                  color={cores[i.tipo]}
                  style={styles.iconeInsight}
                />
                <Txt variant="callout" style={styles.textoInsight}>
                  {i.texto}
                </Txt>
              </Card>
            ))}
          </>
        )}

        {nota && (
          <>
            <SectionLabel>{nota.estabelecimento ?? 'Compra'}</SectionLabel>
            <Card>
              {nota.itens.map((item, n) => (
                <LinhaItem key={`${item.descricao}-${n}`} item={item} styles={styles} colors={colors} />
              ))}
              {nota.total !== null && (
                <View style={[styles.linha, styles.totalLinha]}>
                  <Txt variant="bodyMedium">Total</Txt>
                  <Txt variant="bodyMedium">{money(nota.total)}</Txt>
                </View>
              )}
            </Card>
          </>
        )}

        {fase === 'revisando' && nota && (
          <Button label="Guardar no histórico" icon="save-outline" full onPress={guardar} />
        )}
        {fase === 'salvo' && (
          <Banner
            tone="info"
            message={
              lancado !== null
                ? `Lançado: ${money(lancado)} em ${dataBR(dataLancada)}. Os preços ficaram guardados pra comparação.`
                : 'Compra registrada. Os preços ficaram guardados pra comparação.'
            }
          />
        )}
        <Button label="Ler outra nota" icon="scan" variant="secondary" full onPress={recomecar} />
      </Screen>
    );
  }

  return (
    <View style={styles.cheio}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={(e) => aoLer(e.data)}
      />

      {/* Moldura: mira onde encostar o QR */}
      <View style={styles.sobreposicao} pointerEvents="none">
        <View style={styles.moldura} />
        <Txt variant="callout" color="#FFFFFF" center style={styles.dica}>
          Aponte para o QR do cupom
        </Txt>
      </View>

      <View style={[styles.rodape, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Button label="Digitar a chave" icon="keypad-outline" variant="secondary" full onPress={() => setDigitando(true)} />
      </View>
    </View>
  );
}

/** A chave de acesso digitada à mão: 44 números, em grupos de 4 como no cupom. */
function LeituraPorChave({ onLer, onVoltar }: { onLer: (conteudo: string) => void; onVoltar: () => void }) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [digitos, setDigitos] = useState('');
  const completa = digitos.length === 44;
  const confere = completa && chaveValida(digitos);

  return (
    <Screen>
      <Card>
        <Input
          label="Chave de acesso"
          placeholder="3526 1047 …"
          value={digitos.replace(/(\d{4})(?=\d)/g, '$1 ')}
          onChangeText={(t) => setDigitos(t.replace(/\D/g, '').slice(0, 44))}
          keyboardType="number-pad"
          autoFocus
          onSubmitEditing={() => confere && onLer(digitos)}
          returnKeyType="go"
        />
        <View style={styles.contagem}>
          <Txt variant="caption" color={completa && !confere ? colors.danger : colors.onSurfaceMuted}>
            {completa && !confere ? 'Algum número não confere' : `${digitos.length} de 44`}
          </Txt>
        </View>
        <Button label="Consultar nota" icon="search" full disabled={!confere} onPress={() => onLer(digitos)} />
        <View style={{ height: spacing.sm }} />
        <Button label="Voltar à câmera" icon="scan" variant="secondary" full onPress={onVoltar} />
      </Card>
    </Screen>
  );
}

/** Sem leitor de QR no navegador: cola o link que a Câmera do iPhone leu. */
function LeituraPorLink({ onLer }: { onLer: (conteudo: string) => void }) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [link, setLink] = useState('');

  return (
    <Screen>
      <Card>
        <Txt variant="heading">Cole o link do QR</Txt>
        <Txt variant="callout" color={colors.onSurfaceVariant} style={styles.explicacao}>
          Este navegador não lê QR pela câmera. Abra a Câmera do iPhone, aponte
          para o QR do cupom, toque e segure no link que aparece e escolha
          "Copiar". Depois cole aqui.
        </Txt>
        <Input
          label="Link ou chave da nota"
          placeholder="https://…"
          value={link}
          onChangeText={setLink}
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={() => link.trim() && onLer(link.trim())}
          returnKeyType="go"
        />
        <View style={{ height: spacing.lg }} />
        <Button
          label="Consultar nota"
          icon="search"
          full
          onPress={() => link.trim() && onLer(link.trim())}
        />
      </Card>
    </Screen>
  );
}

function LinhaItem({
  item,
  styles,
  colors,
}: {
  item: ItemNota;
  styles: ReturnType<typeof criarEstilos>;
  colors: Paleta;
}) {
  // O preço por litro/quilo fica visível de propósito: é o número que deixa
  // embalagem grande e pequena comparáveis, e é dele que sai o insight da
  // próxima compra. Em item vendido por unidade ele não diz nada, então some.
  const porBase =
    item.precoBase !== null && item.unidadeBase && item.unidadeBase !== 'un'
      ? `  ·  ${money(item.precoBase)}/${item.unidadeBase}`
      : '';

  return (
    <View style={styles.item}>
      <View style={styles.itemTexto}>
        <Txt variant="bodyMedium">{item.descricao}</Txt>
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          {`${item.quantidade} ${item.unidade} × ${money(item.valorUnitario)}${porBase}`}
        </Txt>
      </View>
      <Txt variant="bodyMedium">{money(item.valorTotal)}</Txt>
    </View>
  );
}

const ICONE_INSIGHT: Record<InsightPreco['tipo'], keyof typeof Ionicons.glyphMap> = {
  mais_caro: 'trending-up',
  mais_barato: 'trending-down',
};

// A regra do app: gasto que sobe é vermelho, o que desce é verde — igual ao
// Financeiro. Quem não distingue as duas cores ainda lê a seta do ícone.
const COR_INSIGHT = (colors: Paleta): Record<InsightPreco['tipo'], string> => ({
  mais_caro: colors.danger,
  mais_barato: colors.success,
});

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    cheio: { flex: 1, backgroundColor: '#000' },
    sobreposicao: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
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
    rodape: { position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: 0 },
    contagem: { alignItems: 'flex-end', marginTop: spacing.xs, marginBottom: spacing.lg },
    explicacao: { marginVertical: spacing.md },
    insight: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
    iconeInsight: { marginTop: 2 },
    textoInsight: { flex: 1 },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      paddingVertical: spacing.sm,
    },
    itemTexto: { flex: 1, gap: 2 },
    linha: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.sm,
    },
    totalLinha: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.outlineVariant,
      marginTop: spacing.sm,
    },
  });

import React, { useCallback, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Banner,
  Button,
  Card,
  Chip,
  EmptyState,
  IconBadge,
  Input,
  Loading,
  Screen,
  SectionLabel,
  Txt,
} from '../components';
import { useResource } from '../data/useResource';
import { createAsset, deleteAsset, getAssets, updateAsset } from '../data/api';
import {
  ASSET_KINDS,
  ASSET_KIND_LABEL,
  type Asset,
  type AssetKind,
} from '../data/types';
import { CAMPOS_POR_TIPO, ICONE_POR_TIPO, resumoDoBem } from '../lib/patrimonio';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { money } from '../lib/date';
import { useAlturaTeclado } from '../lib/useTeclado';
import { Alerta as Alert } from '../components';

const COR_POR_TIPO = (colors: Paleta): Record<AssetKind, string> => ({
  imovel: colors.blue,
  veiculo: colors.orange,
  outro: colors.violet,
});

const paraNumero = (s: string) => parseFloat(s.replace(/\./g, '').replace(',', '.'));

export function PatrimonioScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { data, loading, refreshing, error, clearError, reload, mutate } = useResource(
    getAssets,
    [] as Asset[],
  );
  const [editando, setEditando] = useState<Asset | 'novo' | null>(null);

  const bruto = data.reduce((s, a) => s + a.value, 0);
  const dividas = data.reduce((s, a) => s + (a.debt ?? 0), 0);
  const liquido = bruto - dividas;

  const remover = useCallback(
    (a: Asset) => {
      Alert.alert('Remover bem', `"${a.name}" sai do patrimônio.`, [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover',
          style: 'destructive',
          onPress: () =>
            mutate(
              (prev) => prev.filter((x) => x.id !== a.id),
              () => deleteAsset(a.id),
            ),
        },
      ]);
    },
    [mutate],
  );

  if (loading) return <Screen><Loading /></Screen>;

  return (
    <>
      <Screen onRefresh={reload} refreshing={refreshing}>
        {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

        <Card>
          <Txt variant="caption" color={colors.onSurfaceMuted}>
            PATRIMÔNIO LÍQUIDO
          </Txt>
          <Txt variant="numericLarge" color={liquido < 0 ? colors.danger : colors.onSurface}>
            {money(liquido)}
          </Txt>
          {dividas > 0 && (
            <Txt variant="caption" color={colors.onSurfaceVariant} style={{ marginTop: spacing.xs }}>
              {money(bruto)} em bens menos {money(dividas)} ainda devidos
            </Txt>
          )}
        </Card>

        <Button label="Adicionar bem" icon="add" full onPress={() => setEditando('novo')} />

        {data.length === 0 ? (
          <Card>
            <EmptyState
              icon="home-outline"
              title="Nenhum bem cadastrado"
              body="Adicione a casa, a moto, o que for — cada tipo pede os campos que fazem sentido pra ele."
              actionLabel="Adicionar o primeiro"
              onAction={() => setEditando('novo')}
            />
          </Card>
        ) : (
          ASSET_KINDS.map((kind) => {
            const doTipo = data.filter((a) => a.kind === kind);
            if (doTipo.length === 0) return null;
            return (
              <View key={kind} style={styles.grupo}>
                <SectionLabel
                  right={
                    <Txt variant="caption" color={colors.onSurfaceMuted}>
                      {money(doTipo.reduce((s, a) => s + a.value, 0))}
                    </Txt>
                  }
                >
                  {ASSET_KIND_LABEL[kind]}
                </SectionLabel>

                {doTipo.map((a) => {
                  const resumo = resumoDoBem(a.kind, a.details);
                  return (
                    <Card key={a.id} padded={false}>
                      <Pressable
                        style={styles.linha}
                        onPress={() => setEditando(a)}
                        accessibilityRole="button"
                        accessibilityLabel={`Editar ${a.name}`}
                      >
                        <IconBadge icon={ICONE_POR_TIPO[a.kind]} color={COR_POR_TIPO(colors)[a.kind]} size={40} />
                        <View style={styles.info}>
                          <Txt variant="subheading" numberOfLines={1}>
                            {a.name}
                          </Txt>
                          {!!resumo && (
                            <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
                              {resumo}
                            </Txt>
                          )}
                          {a.debt !== null && a.debt > 0 && (
                            <Txt variant="caption" color={colors.warning}>
                              devendo {money(a.debt)} · líquido {money(a.value - a.debt)}
                            </Txt>
                          )}
                        </View>
                        <View style={styles.valorCol}>
                          <Txt variant="numeric">{money(a.value)}</Txt>
                          <Pressable
                            onPress={() => remover(a)}
                            hitSlop={12}
                            accessibilityRole="button"
                            accessibilityLabel={`Remover ${a.name}`}
                          >
                            <Ionicons name="trash-outline" size={18} color={colors.onSurfaceMuted} />
                          </Pressable>
                        </View>
                      </Pressable>
                    </Card>
                  );
                })}
              </View>
            );
          })
        )}
      </Screen>

      <BemSheet
        key={editando === 'novo' ? 'novo' : (editando?.id ?? 'fechado')}
        asset={editando === 'novo' ? null : editando}
        visible={editando !== null}
        onClose={() => setEditando(null)}
        onSalvo={() => {
          setEditando(null);
          reload();
        }}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
function BemSheet({
  asset,
  visible,
  onClose,
  onSalvo,
}: {
  asset: Asset | null;
  visible: boolean;
  onClose: () => void;
  onSalvo: () => void;
}) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const teclado = useAlturaTeclado();
  const [kind, setKind] = useState<AssetKind>(asset?.kind ?? 'imovel');
  const [name, setName] = useState(asset?.name ?? '');
  const [valor, setValor] = useState(asset ? String(asset.value).replace('.', ',') : '');
  const [divida, setDivida] = useState(
    asset?.debt != null ? String(asset.debt).replace('.', ',') : '',
  );
  const [details, setDetails] = useState<Record<string, string>>(asset?.details ?? {});
  const [salvando, setSalvando] = useState(false);

  const campos = CAMPOS_POR_TIPO[kind];

  async function salvar() {
    const value = paraNumero(valor);
    if (!name.trim() || !Number.isFinite(value) || value <= 0) {
      Alert.alert('Faltou preencher', 'Informe um nome e um valor maior que zero.');
      return;
    }
    const debt = divida.trim() ? paraNumero(divida) : null;
    if (debt !== null && (!Number.isFinite(debt) || debt < 0)) {
      Alert.alert('Dívida inválida', 'Informe um número, ou deixe vazio.');
      return;
    }

    setSalvando(true);
    try {
      const corpo = { kind, name: name.trim(), value, debt, details };
      if (asset) await updateAsset(asset.id, corpo);
      else await createAsset(corpo);
      onSalvo();
    } catch (e) {
      Alert.alert('Não consegui salvar', e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fechar" />
      <View style={[styles.sheet, { paddingBottom: teclado + spacing.xxl }]}>
        <View style={styles.grabber} />
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Txt variant="title">{asset ? 'Editar bem' : 'Novo bem'}</Txt>

          <View style={styles.chips}>
            {ASSET_KINDS.map((k) => (
              <Chip
                key={k}
                label={ASSET_KIND_LABEL[k]}
                selected={kind === k}
                onPress={() => setKind(k)}
              />
            ))}
          </View>

          <Input
            label="Nome"
            placeholder={kind === 'imovel' ? 'Apartamento' : kind === 'veiculo' ? 'Minha moto' : 'Bem'}
            value={name}
            onChangeText={setName}
          />
          <View style={styles.gap} />
          <Input
            label="Valor atual (R$)"
            placeholder="0,00"
            value={valor}
            onChangeText={setValor}
            keyboardType="decimal-pad"
          />
          <View style={styles.gap} />
          <Input
            label="Ainda devo (R$)"
            placeholder="vazio se quitado"
            value={divida}
            onChangeText={setDivida}
            keyboardType="decimal-pad"
            hint="Financiamento em aberto. O líquido desconta isso."
          />

          {/* Campos que só existem pra este tipo de bem */}
          <SectionLabel>{`Detalhes de ${ASSET_KIND_LABEL[kind].toLowerCase()}`}</SectionLabel>
          {campos.map((c) => (
            <View key={c.chave}>
              <Input
                label={c.rotulo}
                placeholder={c.placeholder}
                value={details[c.chave] ?? ''}
                onChangeText={(t) => setDetails((d) => ({ ...d, [c.chave]: t }))}
                keyboardType={c.teclado === 'numero' ? 'decimal-pad' : 'default'}
              />
              <View style={styles.gap} />
            </View>
          ))}

          <View style={styles.acoes}>
            <Button label="Cancelar" variant="secondary" onPress={onClose} style={styles.flex} />
            <Button label="Salvar" loading={salvando} onPress={salvar} style={styles.flex} />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  flex: { flex: 1 },
  gap: { height: spacing.lg },
  grupo: { gap: spacing.sm },
  linha: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  info: { flex: 1, gap: 2 },
  valorCol: { alignItems: 'flex-end', gap: spacing.sm },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    backgroundColor: colors.surfaceHighest,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    maxHeight: '88%',
    gap: spacing.md,
  },
  grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.outline, alignSelf: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.md },
  acoes: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
});

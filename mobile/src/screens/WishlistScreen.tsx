import React, { useCallback, useMemo, useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  Input,
  Loading,
  Screen,
  SectionLabel,
  Txt,
} from '../components';
import { useResource } from '../data/useResource';
import {
  addWishOption,
  createWish,
  deleteWish,
  deleteWishOption,
  getWishes,
  updateWish,
} from '../data/api';
import type { Wish } from '../data/types';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { money, shortStamp } from '../lib/date';
import { useAlturaTeclado } from '../lib/useTeclado';
import { Alerta as Alert } from '../components';

/** Mostra só o domínio: "amazon.com.br" em vez da URL gigante de tracking. */
function dominio(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url.slice(0, 28);
  }
}

export function WishlistScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { data, loading, refreshing, error, clearError, reload, mutate } = useResource(
    getWishes,
    [] as Wish[],
  );
  const [novoDesejo, setNovoDesejo] = useState('');
  const [addOpcaoEm, setAddOpcaoEm] = useState<Wish | null>(null);

  const querendo = data.filter((w) => !w.bought);
  const comprados = data.filter((w) => w.bought);

  const criar = useCallback(async () => {
    const title = novoDesejo.trim();
    if (!title) return;
    setNovoDesejo('');
    try {
      const w = await createWish(title);
      mutate((prev) => [w, ...prev], async () => {});
    } catch (e) {
      Alert.alert('Não consegui criar', e instanceof Error ? e.message : 'Tente de novo.');
    }
  }, [novoDesejo, mutate]);

  const alternarComprado = useCallback(
    (w: Wish) =>
      mutate(
        (prev) => prev.map((x) => (x.id === w.id ? { ...x, bought: !x.bought } : x)),
        () => updateWish(w.id, { bought: !w.bought }),
      ),
    [mutate],
  );

  const remover = useCallback(
    (w: Wish) => {
      Alert.alert('Remover desejo', `"${w.title}" e suas opções saem da lista.`, [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover',
          style: 'destructive',
          onPress: () =>
            mutate(
              (prev) => prev.filter((x) => x.id !== w.id),
              () => deleteWish(w.id),
            ),
        },
      ]);
    },
    [mutate],
  );

  const removerOpcao = useCallback(
    (w: Wish, opcaoId: number) =>
      mutate(
        (prev) =>
          prev.map((x) =>
            x.id === w.id ? { ...x, options: x.options.filter((o) => o.id !== opcaoId) } : x,
          ),
        () => deleteWishOption(opcaoId),
      ),
    [mutate],
  );

  if (loading) return <Screen><Loading /></Screen>;

  const cartao = (w: Wish) => {
    const precos = w.options.map((o) => o.price).filter((p): p is number => p !== null);
    const maisBarato = precos.length ? Math.min(...precos) : null;

    return (
      <Card key={w.id} padded={false}>
        <View style={styles.cabecalho}>
          <Pressable
            onPress={() => alternarComprado(w)}
            hitSlop={8}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: w.bought }}
            accessibilityLabel={`Marcar ${w.title} como comprado`}
          >
            <Ionicons
              name={w.bought ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={w.bought ? colors.success : colors.onSurfaceMuted}
            />
          </Pressable>

          <View style={styles.flex}>
            <Txt
              variant="subheading"
              numberOfLines={2}
              color={w.bought ? colors.onSurfaceMuted : colors.onSurface}
              style={w.bought ? styles.riscado : undefined}
            >
              {w.title}
            </Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              {w.options.length === 0
                ? 'sem opções ainda'
                : `${w.options.length} ${w.options.length === 1 ? 'opção' : 'opções'}`}
              {maisBarato !== null ? ` · menor ${money(maisBarato)}` : ''}
            </Txt>
          </View>

          <Pressable
            onPress={() => remover(w)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={`Remover ${w.title}`}
          >
            <Ionicons name="trash-outline" size={18} color={colors.onSurfaceMuted} />
          </Pressable>
        </View>

        {w.options.map((o) => {
          const ehMaisBarato = o.price !== null && o.price === maisBarato && w.options.length > 1;
          return (
            <View key={o.id} style={styles.opcao}>
              <View style={styles.flex}>
                <View style={styles.opcaoTopo}>
                  {o.price !== null && (
                    <Txt variant="numeric" color={ehMaisBarato ? colors.success : colors.onSurface}>
                      {money(o.price)}
                    </Txt>
                  )}
                  {ehMaisBarato && (
                    <View style={styles.selo}>
                      <Txt variant="caption" color={colors.onPrimary}>
                        menor preço
                      </Txt>
                    </View>
                  )}
                </View>
                {!!o.description && (
                  <Txt variant="callout" color={colors.onSurfaceVariant} numberOfLines={2}>
                    {o.description}
                  </Txt>
                )}
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  {o.url ? `${dominio(o.url)} · ` : ''}
                  {shortStamp(o.createdAt)}
                </Txt>
              </View>

              {!!o.url && (
                <Pressable
                  onPress={() => Linking.openURL(o.url!).catch(() => Alert.alert('Link inválido'))}
                  hitSlop={10}
                  accessibilityRole="link"
                  accessibilityLabel="Abrir link"
                >
                  <Ionicons name="open-outline" size={18} color={colors.primary} />
                </Pressable>
              )}
              <Pressable
                onPress={() => removerOpcao(w, o.id)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Remover opção"
              >
                <Ionicons name="close" size={16} color={colors.onSurfaceMuted} />
              </Pressable>
            </View>
          );
        })}

        <Pressable
          onPress={() => setAddOpcaoEm(w)}
          style={styles.addOpcao}
          accessibilityRole="button"
          accessibilityLabel={`Adicionar opção em ${w.title}`}
        >
          <Ionicons name="add" size={16} color={colors.primary} />
          <Txt variant="caption" color={colors.primaryText}>
            Adicionar link / preço
          </Txt>
        </Pressable>
      </Card>
    );
  };

  return (
    <>
      <Screen onRefresh={reload} refreshing={refreshing}>
        {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

        <Card>
          <View style={styles.addRow}>
            <Input
              flexible
              placeholder="O que você quer comprar?"
              value={novoDesejo}
              onChangeText={setNovoDesejo}
              onSubmitEditing={criar}
              returnKeyType="done"
            />
            <Button icon="add" onPress={criar} a11yLabel="Criar desejo" disabled={!novoDesejo.trim()} />
          </View>
        </Card>

        {querendo.length === 0 && comprados.length === 0 ? (
          <Card>
            <EmptyState
              icon="gift-outline"
              title="Wishlist vazia"
              body="Crie um desejo e vá juntando os links que achar. Ele marca o mais barato sozinho."
            />
          </Card>
        ) : (
          <>
            {querendo.length > 0 && (
              <>
                <SectionLabel
                  right={
                    <Txt variant="caption" color={colors.onSurfaceMuted}>
                      {querendo.length}
                    </Txt>
                  }
                >
                  Quero comprar
                </SectionLabel>
                {querendo.map(cartao)}
              </>
            )}
            {comprados.length > 0 && (
              <>
                <SectionLabel>Já comprei</SectionLabel>
                {comprados.map(cartao)}
              </>
            )}
          </>
        )}
      </Screen>

      <OpcaoSheet
        key={addOpcaoEm?.id ?? 'fechado'}
        wish={addOpcaoEm}
        onClose={() => setAddOpcaoEm(null)}
        onSalvo={() => {
          setAddOpcaoEm(null);
          reload();
        }}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
function OpcaoSheet({
  wish,
  onClose,
  onSalvo,
}: {
  wish: Wish | null;
  onClose: () => void;
  onSalvo: () => void;
}) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const teclado = useAlturaTeclado();
  const [url, setUrl] = useState('');
  const [preco, setPreco] = useState('');
  const [desc, setDesc] = useState('');
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    if (!wish) return;
    const price = preco.trim() ? parseFloat(preco.replace(/\./g, '').replace(',', '.')) : null;
    if (price !== null && (!Number.isFinite(price) || price < 0)) {
      Alert.alert('Preço inválido', 'Informe um número, ou deixe vazio.');
      return;
    }
    if (!url.trim() && price === null && !desc.trim()) {
      Alert.alert('Vazio', 'Preencha pelo menos o link, o preço ou a descrição.');
      return;
    }
    setSalvando(true);
    try {
      await addWishOption(wish.id, {
        url: url.trim() || null,
        price,
        description: desc.trim() || null,
      });
      onSalvo();
    } catch (e) {
      Alert.alert('Não consegui salvar', e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal visible={!!wish} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fechar" />
      <View style={[styles.sheet, { paddingBottom: teclado + spacing.xxl }]}>
        <View style={styles.grabber} />
        <Txt variant="title" numberOfLines={1}>
          {wish?.title}
        </Txt>
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          A data de inclusão é registrada sozinha.
        </Txt>

        <Input
          label="Link"
          placeholder="https://..."
          value={url}
          onChangeText={setUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
        <Input label="Preço (R$)" placeholder="0,00" value={preco} onChangeText={setPreco} keyboardType="decimal-pad" />
        <Input label="Descrição breve" placeholder="Ex.: 256 GB, cor preta" value={desc} onChangeText={setDesc} />

        <View style={styles.acoes}>
          <Button label="Cancelar" variant="secondary" onPress={onClose} style={styles.flex} />
          <Button label="Salvar" loading={salvando} onPress={salvar} style={styles.flex} />
        </View>
      </View>
    </Modal>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  flex: { flex: 1 },
  addRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  riscado: { textDecorationLine: 'line-through' },
  opcao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outlineVariant,
  },
  opcaoTopo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  selo: {
    backgroundColor: colors.success,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  addOpcao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outlineVariant,
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    backgroundColor: colors.surfaceHighest,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    padding: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.outline, alignSelf: 'center' },
  acoes: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
});

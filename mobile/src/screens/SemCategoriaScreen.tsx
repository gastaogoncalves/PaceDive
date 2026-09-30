import React, { useMemo, useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import { Alerta as Alert, Banner, Button, Card, EmptyState, Loading, Screen, SectionLabel, Txt, avisar } from '../components';
import { useResource } from '../data/useResource';
import { classificarSemCategoria, getSemCategoria, type SemCategoria } from '../data/api';
import { ROTULO_CATEGORIA } from '../lib/categoriasDeGasto';
import { money } from '../lib/date';
import { spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Sem categoria (pedido do dono, 01/10/2026): os gastos e os produtos das
// notas que ficaram sem categoria. O que as regras de hoje já reconhecem vem
// com a sugestão, e um toque classifica tudo de uma vez (só PREENCHE o vazio —
// categoria escolhida nunca muda). O que continua sem saber vira uma tabela
// pra compartilhar e mapear.

const nomeDaCategoria = (c: string) => ROTULO_CATEGORIA[c] ?? c.charAt(0).toUpperCase() + c.slice(1);

function tabela(d: SemCategoria): string {
  const g = d.gastos.filter((x) => !x.sugestao);
  const p = d.produtos.filter((x) => !x.sugestao);
  const linhas: string[] = [];
  if (g.length) {
    linhas.push('GASTOS SEM CATEGORIA', '| Descrição | Valor | Data |', '|---|---:|---|');
    for (const x of g) linhas.push(`| ${x.desc} | ${x.valor.toFixed(2).replace('.', ',')} | ${x.date.split('-').reverse().join('/')} |`);
  }
  if (p.length) {
    if (linhas.length) linhas.push('');
    linhas.push('PRODUTOS SEM CATEGORIA', '| Produto | Vezes |', '|---|---:|');
    for (const x of p) linhas.push(`| ${x.descricao} | ${x.vezes} |`);
  }
  return linhas.join('\n');
}

export function SemCategoriaScreen() {
  const colors = useCores();
  const s = useMemo(() => criarEstilos(colors), [colors]);
  const { data, loading, refreshing, error, clearError, reload } = useResource<SemCategoria>(getSemCategoria, {
    gastos: [],
    produtos: [],
  });
  const [classificando, setClassificando] = useState(false);

  const daPraClassificar = data.gastos.filter((g) => g.sugestao).length + data.produtos.filter((p) => p.sugestao).length;
  const pendentes = data.gastos.filter((g) => !g.sugestao).length + data.produtos.filter((p) => !p.sugestao).length;

  async function classificar() {
    setClassificando(true);
    try {
      const r = await classificarSemCategoria();
      const n = r.gastos + r.produtos;
      avisar(n === 1 ? '1 item classificado' : `${n} itens classificados`);
      reload();
    } catch (e) {
      Alert.alert('Não consegui classificar', e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setClassificando(false);
    }
  }

  async function compartilhar() {
    const texto = tabela(data);
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(texto);
        avisar('Lista copiada');
      } else {
        await Share.share({ message: texto });
      }
    } catch {
      // Cancelou o compartilhamento: nada a fazer.
    }
  }

  if (loading) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  const vazio = data.gastos.length === 0 && data.produtos.length === 0;

  return (
    <Screen onRefresh={reload} refreshing={refreshing}>
      {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

      {vazio ? (
        <Card>
          <EmptyState icon="pricetags-outline" title="Tudo com categoria" />
        </Card>
      ) : (
        <Card>
          <View style={s.numeros}>
            <View style={s.numero}>
              <Txt variant="numericLarge">{data.gastos.length}</Txt>
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                {data.gastos.length === 1 ? 'gasto' : 'gastos'}
              </Txt>
            </View>
            <View style={[s.divisorV, { backgroundColor: colors.outlineVariant }]} />
            <View style={s.numero}>
              <Txt variant="numericLarge">{data.produtos.length}</Txt>
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                {data.produtos.length === 1 ? 'produto' : 'produtos'}
              </Txt>
            </View>
          </View>
          {daPraClassificar > 0 && (
            <Button
              label={`Classificar ${daPraClassificar} ${daPraClassificar === 1 ? 'item' : 'itens'}`}
              icon="checkmark-done"
              full
              loading={classificando}
              onPress={classificar}
            />
          )}
          {pendentes > 0 && (
            <>
              <View style={{ height: spacing.sm }} />
              <Button label="Compartilhar os que faltam" icon="share-outline" variant="secondary" full onPress={compartilhar} />
            </>
          )}
        </Card>
      )}

      {data.gastos.length > 0 && (
        <>
          <SectionLabel>Gastos</SectionLabel>
          <Card padded={false}>
            {data.gastos.map((g, i) => (
              <Linha
                key={g.id}
                primeira={i === 0}
                titulo={g.desc}
                legenda={`${g.date.split('-').reverse().slice(0, 2).join('/')} · ${money(g.valor)}`}
                sugestao={g.sugestao ? nomeDaCategoria(g.sugestao) : null}
                colors={colors}
              />
            ))}
          </Card>
        </>
      )}

      {data.produtos.length > 0 && (
        <>
          <SectionLabel>Produtos das notas</SectionLabel>
          <Card padded={false}>
            {data.produtos.map((p, i) => (
              <Linha
                key={p.descricao}
                primeira={i === 0}
                titulo={p.descricao}
                legenda={p.vezes === 1 ? '1 vez' : `${p.vezes} vezes`}
                sugestao={p.sugestao ? nomeDaCategoria(p.sugestao) : null}
                colors={colors}
              />
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}

/** Uma linha: o nome, a legenda e, à direita, a categoria sugerida (ou "—"). */
function Linha({
  titulo,
  legenda,
  sugestao,
  primeira,
  colors,
}: {
  titulo: string;
  legenda: string;
  sugestao: string | null;
  primeira: boolean;
  colors: Paleta;
}) {
  return (
    <View style={[estilosDaLinha.linha, !primeira && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant }]}>
      <View style={{ flex: 1 }}>
        <Txt variant="body" numberOfLines={1}>
          {titulo}
        </Txt>
        <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
          {legenda}
        </Txt>
      </View>
      <Txt variant="caption" color={sugestao ? colors.onSurface : colors.onSurfaceMuted} numberOfLines={1} style={estilosDaLinha.sugestao}>
        {sugestao ?? '—'}
      </Txt>
    </View>
  );
}

const estilosDaLinha = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, minHeight: touch.min + 8, paddingVertical: spacing.sm },
  sugestao: { maxWidth: 130, textAlign: 'right' },
});

const criarEstilos = (_colors: Paleta) =>
  StyleSheet.create({
    numeros: { flexDirection: 'row', marginBottom: spacing.lg },
    numero: { flex: 1, alignItems: 'center', gap: 2 },
    divisorV: { width: StyleSheet.hairlineWidth },
  });

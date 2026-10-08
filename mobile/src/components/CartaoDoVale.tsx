import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Card } from './Card';
import { Txt } from './Txt';
import { SectionLabel } from './SectionLabel';
import { IconBadge } from './IconBadge';
import { EmptyState } from './EmptyState';
import { EditarValor, type CampoEdicao } from './EditarValor';
import { Alerta as Alert } from './Dialogo';
import { apagarVale, criarVale, editarVale, getVales, type Vale, type Vales } from '../data/api';
import { money, todayISO } from '../lib/date';
import { paraNumero } from '../lib/numero';
import { extrairDataPassada } from '../lib/comandoVoz';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// VA/VR (pedido do dono, 07/10): o crédito do vale-alimentação e do
// vale-refeição e os gastos pagos com eles. É uma entrada, mas NÃO é dinheiro
// na conta — por isso nada daqui entra no Saldo, no gráfico nem no resumo.
// O cartão mostra o saldo de cada vale (o que sobra fica pro mês seguinte) e
// os lançamentos do mês que está na tela.

const VAZIO: Vales = { saldo: { VA: 0, VR: 0 }, itens: [] };
const paraTela = (iso: string) => iso.split('-').reverse().join('/');

function lerData(texto: string): string {
  const t = texto.trim();
  const lida = extrairDataPassada(/^\d{1,2}$/.test(t) ? `dia ${t}` : t).date;
  if (!lida) throw new Error('Não entendi a data. Escreva como 25/09/2026.');
  return lida;
}

function campos(v: Vale | null): CampoEdicao[] {
  return [
    {
      chave: 'beneficio',
      rotulo: 'Vale',
      valor: v?.beneficio ?? 'VR',
      opcoes: [
        { valor: 'VR', rotulo: 'VR · refeição' },
        { valor: 'VA', rotulo: 'VA · alimentação' },
      ],
    },
    {
      chave: 'tipo',
      rotulo: 'Tipo',
      valor: v?.tipo ?? 'gasto',
      opcoes: [
        { valor: 'gasto', rotulo: 'Gasto' },
        { valor: 'credito', rotulo: 'Crédito' },
      ],
    },
    { chave: 'desc', rotulo: 'Descrição', valor: v?.desc ?? '', placeholder: 'Almoço, mercado, recarga…' },
    { chave: 'amount', rotulo: 'Valor (R$)', valor: v ? String(v.amount).replace('.', ',') : '', tipo: 'dinheiro' },
    { chave: 'date', rotulo: 'Data', valor: paraTela(v?.date ?? todayISO()), tipo: 'data', placeholder: '25/09/2026' },
  ];
}

export function CartaoDoVale({ mes }: { mes: string }) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [dados, setDados] = useState<Vales>(VAZIO);
  const [erro, setErro] = useState<string | null>(null);
  const [aberto, setAberto] = useState<Vale | 'novo' | null>(null);

  const carregar = useCallback(() => {
    let valendo = true;
    getVales(mes)
      .then((d) => {
        if (!valendo) return;
        setDados(d);
        setErro(null);
      })
      .catch((e) => valendo && setErro(e instanceof Error ? e.message : 'Não consegui carregar.'));
    return () => {
      valendo = false;
    };
  }, [mes]);
  // ao entrar na tela e ao trocar de mês
  useFocusEffect(carregar);

  async function salvar(v: Record<string, string>) {
    const corpo = {
      beneficio: v.beneficio as Vale['beneficio'],
      tipo: v.tipo as Vale['tipo'],
      desc: v.desc.trim(),
      amount: paraNumero(v.amount),
      date: lerData(v.date),
    };
    if (aberto === 'novo') await criarVale(corpo);
    else if (aberto) await editarVale(aberto.id, corpo);
    setAberto(null);
    carregar();
  }

  function excluir(v: Vale) {
    Alert.alert('Excluir lançamento', `"${v.desc}" será removido do ${v.beneficio}.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          try {
            await apagarVale(v.id);
            carregar();
          } catch (e) {
            Alert.alert('Não consegui excluir', e instanceof Error ? e.message : 'Tente de novo.');
          }
        },
      },
    ]);
  }

  return (
    <>
      <SectionLabel
        right={
          <Pressable
            onPress={() => setAberto('novo')}
            hitSlop={10}
            style={({ pressed }) => [styles.botaoMais, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
            accessibilityLabel="Novo lançamento no VA/VR"
          >
            <Ionicons name="add" size={20} color={colors.onPrimary} />
          </Pressable>
        }
      >
        VA / VR
      </SectionLabel>
      <Card padded={false}>
        {/* Os dois saldos lado a lado, mesmo tamanho. */}
        <View style={styles.saldos}>
          {(['VA', 'VR'] as const).map((b, i) => (
            <React.Fragment key={b}>
              {i > 0 && <View style={styles.divisorV} />}
              <View style={styles.saldo}>
                <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
                  {b === 'VA' ? 'VA · alimentação' : 'VR · refeição'}
                </Txt>
                <Txt
                  variant="numeric"
                  color={dados.saldo[b] < 0 ? colors.danger : colors.onSurface}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {erro ? '—' : money(dados.saldo[b])}
                </Txt>
              </View>
            </React.Fragment>
          ))}
        </View>
        <View style={styles.divisorH} />
        {erro ? (
          <Txt variant="caption" color={colors.danger} style={styles.recado}>
            {erro}
          </Txt>
        ) : dados.itens.length === 0 ? (
          <View style={{ padding: spacing.lg }}>
            <EmptyState icon="card-outline" title="Nada no VA/VR neste mês" />
          </View>
        ) : (
          dados.itens.map((v, i) => (
            <View key={v.id}>
              {i > 0 && <View style={styles.divisorH} />}
              <Pressable
                style={({ pressed }) => [styles.linha, pressed && { backgroundColor: colors.surfaceHigh }]}
                onPress={() => setAberto(v)}
                accessibilityRole="button"
                accessibilityLabel={`Editar ${v.desc}`}
              >
                <IconBadge
                  icon={v.tipo === 'credito' ? 'arrow-down' : 'arrow-up'}
                  color={v.tipo === 'credito' ? colors.green : colors.gasto}
                  size={34}
                />
                <View style={styles.flex}>
                  <Txt variant="bodyMedium" numberOfLines={1}>
                    {v.desc}
                  </Txt>
                  <Txt variant="caption" color={colors.onSurfaceMuted}>
                    {v.beneficio} · {paraTela(v.date).slice(0, 5)}
                  </Txt>
                </View>
                <Txt variant="numeric" color={v.tipo === 'credito' ? colors.success : colors.onSurfaceVariant}>
                  {money(v.amount)}
                </Txt>
                <Pressable
                  onPress={() => excluir(v)}
                  hitSlop={12}
                  accessibilityRole="button"
                  accessibilityLabel={`Excluir ${v.desc}`}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.onSurfaceMuted} />
                </Pressable>
              </Pressable>
            </View>
          ))
        )}
      </Card>

      <EditarValor
        key={aberto === null ? 'fechado' : aberto === 'novo' ? 'novo' : aberto.id}
        titulo={aberto === 'novo' ? 'Novo no VA/VR' : 'Editar no VA/VR'}
        campos={aberto === null ? null : campos(aberto === 'novo' ? null : aberto)}
        onFechar={() => setAberto(null)}
        onSalvar={salvar}
      />
    </>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    flex: { flex: 1 },
    saldos: { flexDirection: 'row', paddingVertical: spacing.md },
    saldo: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: spacing.md },
    divisorV: { width: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant },
    divisorH: { height: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant },
    recado: { padding: spacing.lg },
    linha: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    botaoMais: {
      width: 30,
      height: 30,
      borderRadius: radius.sm,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

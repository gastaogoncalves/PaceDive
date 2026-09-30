import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, LayoutAnimation, Modal, Platform, Pressable, StyleSheet, UIManager, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  BaixarResumo,
  Banner,
  Button,
  Card,
  Chip,
  EditarValor,
  EmptyState,
  GraficoSeisMeses,
  IconBadge,
  Input,
  Loading,
  NaoLidasDoBanco,
  Odometro,
  Screen,
  SectionLabel,
  Txt,
} from '../components';
import { useResource } from '../data/useResource';
import {
  apiIsConfigured,
  createExpense,
  createIncome,
  deleteExpense,
  deleteInvestment,
  deleteIncome,
  getExpenses,
  getIncomes,
  getInvestments,
  getResumoMensal,
  updateIncome,
  reajustarEntrada,
  updateInvestment,
  createInvestment,
} from '../data/api';
import type { Expense, ExpenseType, Income, Investment } from '../data/types';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import type { FinanceiroStackParamList } from '../navigation/types';
import { paraNumero, type CampoEdicao } from '../components';
import { radius, spacing, useCores, useTema } from '../theme';
import type { Paleta } from '../theme/paletas';
import { addDays, money, todayISO } from '../lib/date';
import { extrairDataPassada } from '../lib/comandoVoz';
import { camposDoGasto, salvarGasto } from '../data/editarGasto';
import { useAlturaTeclado } from '../lib/useTeclado';
import { quandoChegarDoBanco } from '../data/leitorBanco';
import { Alerta as Alert } from '../components';

interface Financeiro {
  expenses: Expense[];
  incomes: Income[];
  investments: Investment[];
  // O último mês vem como previsão (`previsto`), projetado do que é recorrente.
  resumo: { mes: string; entradas: number; saidas: number; saldo: number; previsto?: boolean }[];
}

const VAZIO: Financeiro = { expenses: [], incomes: [], investments: [], resumo: [] };

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

const mesAtual = () => todayISO().slice(0, 7); // 'AAAA-MM'

function deslocaMes(mes: string, delta: number): string {
  const [ano, m] = mes.split('-').map(Number);
  const d = new Date(ano, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const rotuloMes = (mes: string) => {
  const [ano, m] = mes.split('-').map(Number);
  return `${MESES[m - 1]} de ${ano}`;
};

type Lancamento = { kind: 'entrada' | 'saida'; id: number };

type Alcance = 'daqui' | 'tudo' | 'cancelar';

/**
 * Pergunta se o valor novo vale só daqui pra frente ou reescreve o passado.
 *
 * Alert com 3 botões em vez de uma tela: a pergunta aparece no meio de um
 * salvamento, e obrigar a navegar pra responder faria o usuário desistir e
 * aceitar o padrão — que aqui é justamente a escolha que estraga o histórico.
 */
function perguntarAlcance(antes: number, depois: number): Promise<Alcance> {
  return new Promise((resolve) => {
    Alert.alert(
      'Vale a partir de quando?',
      `${money(antes)} → ${money(depois)}

Esse valor vale só deste mês em diante, ` +
        'ou os meses passados também mudam?',
      [
        { text: 'Deste mês em diante', onPress: () => resolve('daqui') },
        { text: 'Mudar o passado também', style: 'destructive', onPress: () => resolve('tudo') },
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve('cancelar') },
      ],
      { cancelable: true, onDismiss: () => resolve('cancelar') },
    );
  });
}

// LayoutAnimation no Android precisa ser ligado explicitamente
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/** Troca de mês anima em vez de piscar. */
function trocarMesAnimado(setMes: (m: string) => void, mes: string) {
  LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
  setMes(mes);
}

type Props = NativeStackScreenProps<FinanceiroStackParamList, 'FinanceiroHome'>;

export function FinanceiroScreen({ navigation }: Props) {
  const colors = useCores();
  const { valoresOcultos } = useTema();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [mes, setMes] = useState(mesAtual());
  // Cada vez que a aba aparece o saldo rola de novo (Odometro `rodada`).
  const [rodadaDoSaldo, setRodadaDoSaldo] = useState(0);
  useFocusEffect(useCallback(() => setRodadaDoSaldo((r) => r + 1), []));

  // Guarda o que já foi carregado de cada mês. Voltar pra um mês visitado fica
  // instantâneo: os números aparecem do cache e a rede só confirma depois.
  const cache = useRef<Record<string, Financeiro>>({});

  // refaz o fetch quando o mês muda — por isso o fetcher depende de `mes`
  const buscar = useCallback(async (): Promise<Financeiro> => {
    const [expenses, incomes, investments, resumo] = await Promise.all([
      getExpenses(mes),
      getIncomes(mes),
      getInvestments(),
      getResumoMensal(6),
    ]);
    const fresco = { expenses, incomes, investments, resumo };
    cache.current[mes] = fresco;
    return fresco;
  }, [mes]);

  const { data, loading, primeiraCarga, refreshing, error, clearError, reload, mutate, setData } =
    useResource(buscar, VAZIO);

  // Mês já visitado entra na tela antes da resposta da API.
  useEffect(() => {
    const guardado = cache.current[mes];
    if (guardado) setData(guardado);
  }, [mes, setData]);

  // Voltar pra esta tela recarrega. É o que faz o gasto lançado pelo QR code
  // aparecer no mês assim que você fecha o leitor, sem puxar pra atualizar.
  //
  // O `reload` vive numa ref e o efeito não depende de NADA: dependendo dele
  // direto, o efeito reagia a cada troca de mês (e, antes de `reload` ganhar
  // identidade estável, a cada render) e disparava busca em cima de busca.
  const primeiroFoco = useRef(true);
  const recarregar = useRef(reload);
  recarregar.current = reload;
  useFocusEffect(
    useCallback(() => {
      if (primeiroFoco.current) {
        primeiroFoco.current = false; // o useResource já buscou ao montar
        return;
      }
      recarregar.current();
    }, []),
  );
  // Gasto que o leitor do Nubank lançou com a tela aberta: aparece na hora.
  useEffect(() => quandoChegarDoBanco((status) => status === 'lancada' && recarregar.current()), []);
  const [novo, setNovo] = useState<'entrada' | 'saida' | null>(null);
  const [baixando, setBaixando] = useState(false);

  // Edição: guarda o que está sendo editado e como salvar. Antes só dava pra
  // criar e excluir — corrigir um valor exigia apagar e refazer.
  const [editando, setEditando] = useState<{
    titulo: string;
    campos: CampoEdicao[];
    salvar: (v: Record<string, string>) => Promise<void>;
    excluir?: () => Promise<void>;
  } | null>(null);

  const editarGasto = (e: Expense) =>
    setEditando({
      titulo: 'Editar gasto',
      campos: camposDoGasto(e),
      salvar: async (v) => {
        await salvarGasto(e, v);
        reload();
      },
    });

  const editarEntrada = (i: Income) =>
    setEditando({
      titulo: 'Editar entrada',
      campos: [
        { chave: 'desc', rotulo: 'Descrição', valor: i.desc },
        { chave: 'amount', rotulo: 'Valor (R$)', valor: String(i.amount).replace('.', ','), tipo: 'dinheiro' },
      ],
      salvar: async (v) => {
        const novo = paraNumero(v.amount);
        const mudouValor = Math.abs(novo - i.amount) > 0.004;

        // Entrada recorrente é projetada em TODO mês a partir da data dela.
        // Mudar o valor direto reescreveria meses já fechados: um aumento de
        // salário faria parecer que você sempre ganhou o valor novo, e a linha
        // do gráfico mentiria sobre o passado.
        //
        // Só pergunta quando a pergunta faz diferença — valor mudou, e a
        // entrada se repete.
        if (i.recurring && mudouValor) {
          const escolha = await perguntarAlcance(i.amount, novo);
          if (escolha === 'cancelar') return;
          if (escolha === 'daqui') {
            await reajustarEntrada(i.id, novo, mes);
            if (v.desc.trim() !== i.desc) await updateIncome(i.id, { desc: v.desc.trim() });
            reload();
            return;
          }
        }

        await updateIncome(i.id, { desc: v.desc.trim(), amount: novo });
        reload();
      },
    });

  // Novo investimento pelo "+" da seção (pedido do dono). Mesma folha da
  // edição; a data já vem com hoje.
  const novoInvestimento = () =>
    setEditando({
      titulo: 'Novo investimento',
      campos: [
        { chave: 'institution', rotulo: 'Instituição', valor: '', placeholder: 'Nubank, Inter, XP…' },
        { chave: 'product', rotulo: 'Produto', valor: '', placeholder: 'CDB, LCI, Tesouro Selic…' },
        { chave: 'rate', rotulo: 'Taxa', valor: '', placeholder: '130% do CDI', opcional: true },
        { chave: 'amount', rotulo: 'Valor (R$)', valor: '', tipo: 'dinheiro', placeholder: '1.414,38' },
        { chave: 'appliedAt', rotulo: 'Aplicado em (AAAA-MM-DD)', valor: todayISO(), placeholder: todayISO() },
      ],
      salvar: async (v) => {
        const valor = paraNumero(v.amount);
        if (!(valor > 0)) throw new Error('Informe o valor aplicado.');
        // "130%" num CDB/LCI/LCA quer dizer 130% do CDI — é assim que o
        // rendimento é calculado no servidor.
        let taxa = v.rate.trim() || null;
        if (taxa && /^\d+(?:[.,]\d+)?\s*%$/.test(taxa) && /\b(cdb|lci|lca|cri|cra|caixinha)\b/i.test(v.product)) {
          taxa = `${taxa.replace(/\s+/g, '')} do CDI`;
        }
        await createInvestment({
          institution: v.institution.trim(),
          product: v.product.trim(),
          rate: taxa,
          amount: valor,
          appliedAt: /^\d{4}-\d{2}-\d{2}$/.test(v.appliedAt.trim()) ? v.appliedAt.trim() : todayISO(),
          rendimento: null,
        });
        reload();
      },
    });

  const editarInvestimento = (inv: Investment) =>
    setEditando({
      titulo: 'Editar investimento',
      campos: [
        { chave: 'institution', rotulo: 'Instituição', valor: inv.institution },
        { chave: 'product', rotulo: 'Produto', valor: inv.product },
        { chave: 'rate', rotulo: 'Taxa', valor: inv.rate ?? '', placeholder: '130% do CDI' },
        { chave: 'amount', rotulo: 'Valor (R$)', valor: String(inv.amount).replace('.', ','), tipo: 'dinheiro' },
        {
          chave: 'appliedAt',
          rotulo: 'Aplicado em (AAAA-MM-DD)',
          valor: inv.appliedAt,
          placeholder: '2026-01-31',
        },
      ],
      salvar: async (v) => {
        await updateInvestment(inv.id, {
          institution: v.institution.trim(),
          product: v.product.trim(),
          rate: v.rate.trim() || null,
          amount: paraNumero(v.amount),
          // A data manda no rendimento: é dela que o CDI é capitalizado.
          ...(/^\d{4}-\d{2}-\d{2}$/.test(v.appliedAt.trim())
            ? { appliedAt: v.appliedAt.trim() }
            : {}),
        });
        reload();
      },
      // Resgatou? Sai da lista. Antes só dava pra editar, então uma posição
      // encerrada ficava inflando o total pra sempre.
      excluir: async () => {
        await deleteInvestment(inv.id);
        reload();
      },
    });

  const resumo = useMemo(() => {
    // Prefere os totais do resumo (já carregados pros 6 meses): assim o saldo
    // aparece instantâneo ao trocar de mês, sem esperar a lista do mês novo.
    const doResumo = data.resumo.find((r) => r.mes === mes);
    const entradas = doResumo?.entradas ?? data.incomes.reduce((s, i) => s + i.amount, 0);
    const saidas = doResumo?.saidas ?? data.expenses.reduce((s, e) => s + e.amount, 0);
    const fixos = data.expenses.filter((e) => e.type === 'fixo').reduce((s, e) => s + e.amount, 0);
    const investido = data.investments.reduce((s, i) => s + i.amount, 0);
    const rendeu = data.investments.reduce((s, i) => s + (i.rendimento?.liquido ?? 0), 0);
    return {
      entradas,
      saidas,
      fixos,
      variaveis: saidas - fixos,
      saldo: entradas - saidas,
      investido,
      rendeu,
      // quanto da renda o gasto consome — a métrica que realmente importa
    };
  }, [data, mes]);

  const excluir = useCallback(
    (l: Lancamento, nome: string) => {
      Alert.alert('Excluir', `"${nome}" será removido.`, [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () =>
            mutate(
              (prev) =>
                l.kind === 'saida'
                  ? { ...prev, expenses: prev.expenses.filter((e) => e.id !== l.id) }
                  : { ...prev, incomes: prev.incomes.filter((i) => i.id !== l.id) },
              () => (l.kind === 'saida' ? deleteExpense(l.id) : deleteIncome(l.id)),
            ),
        },
      ]);
    },
    [mutate],
  );

  // Ordem das listas de entrada e gasto. Valor primeiro, e maior no topo:
  // a pergunta de quem abre o mês é "pra onde foi o grosso", e em ordem de
  // data o gasto de R$ 1.200 fica escondido entre dez cafés. Data continua a
  // um toque, pra quando a pergunta é "o que aconteceu ontem".
  const [ordem, setOrdem] = useState<'valor' | 'data'>('valor');
  const ordenar = <T extends { amount: number; date: string }>(lista: T[]): T[] =>
    [...lista].sort(
      ordem === 'valor'
        ? // empate no valor cai pra data, pra ordem não mudar entre recargas
          (a, b) => b.amount - a.amount || b.date.localeCompare(a.date)
        : (a, b) => b.date.localeCompare(a.date) || b.amount - a.amount,
    );

  if (primeiraCarga) return <Screen><Loading /></Screen>;

  const negativo = resumo.saldo < 0;
  const porGrupo = [
    // Os dois grupos em VERMELHO: gasto é gasto, e a diferença entre fixo e
    // variável já está dita pelo título do grupo e pelo ícone. Cores
    // diferentes sugeriam que um deles não era saída de dinheiro.
    { titulo: 'Fixos', cor: colors.danger, itens: ordenar(data.expenses.filter((e) => e.type === 'fixo')) },
    { titulo: 'Variáveis', cor: colors.danger, itens: ordenar(data.expenses.filter((e) => e.type === 'variavel')) },
  ];

  return (
    <>
      <Screen onRefresh={reload} refreshing={refreshing}>
        {!apiIsConfigured && (
          <Banner tone="warning" message="Dados de exemplo — configure EXPO_PUBLIC_API_URL no .env." />
        )}
        {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}
        <NaoLidasDoBanco />

        {/* --------------------------------------------------- navegar mês */}
        <View style={styles.mesNav}>
          <Pressable
            onPress={() => trocarMesAnimado(setMes, deslocaMes(mes, -1))}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Mês anterior"
          >
            <Ionicons name="chevron-back" size={22} color={colors.onSurfaceVariant} />
          </Pressable>
          <Pressable onPress={() => trocarMesAnimado(setMes, mesAtual())} accessibilityRole="button">
            <View style={styles.mesTitulo}>
              <Txt variant="heading" center>
                {rotuloMes(mes)}
              </Txt>
              {/* Atualizando em segundo plano: um ponto girando de 14px em vez
                  de um spinner no lugar da tela toda. */}
              {loading && <ActivityIndicator size="small" color={colors.onSurfaceMuted} />}
            </View>
            {mes !== mesAtual() && (
              <Txt variant="caption" color={colors.primaryText} center>
                voltar pro mês atual
              </Txt>
            )}
          </Pressable>
          <Pressable
            onPress={() => trocarMesAnimado(setMes, deslocaMes(mes, 1))}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Próximo mês"
          >
            <Ionicons name="chevron-forward" size={22} color={colors.onSurfaceVariant} />
          </Pressable>
        </View>

        {/* ------------------------------------------- a dinâmica do mês */}
        <Card>
          <Txt variant="caption" color={colors.onSurfaceMuted}>
            SALDO DO MÊS
          </Txt>
          {/* Oculto, nem o sinal nem a cor aparecem: verde/vermelho já diria
              se sobrou ou faltou. */}
          <Odometro
            texto={`${valoresOcultos ? '' : negativo ? '− ' : '+ '}${money(Math.abs(resumo.saldo))}`}
            valor={valoresOcultos ? 0 : resumo.saldo}
            cor={valoresOcultos ? colors.onSurface : negativo ? colors.danger : colors.success}
            corSubiu={colors.success}
            corCaiu={colors.danger}
            // Abrir a aba: os dígitos rolam do zero e a cor anda junto —
            // saldo positivo vem do vermelho pro verde (pedido do dono).
            rodada={valoresOcultos ? undefined : rodadaDoSaldo}
            corDePartida={negativo ? colors.onSurfaceMuted : colors.danger}
          />

          <View style={styles.fluxo}>
            <View style={styles.fluxoItem}>
              <View style={styles.fluxoLabel}>
                <Ionicons name="arrow-down-circle" size={15} color={colors.success} />
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  Entrou
                </Txt>
              </View>
              <Txt variant="numeric" color={colors.success}>
                {money(resumo.entradas)}
              </Txt>
            </View>
            <View style={styles.divisorV} />
            <View style={styles.fluxoItem}>
              <View style={styles.fluxoLabel}>
                <Ionicons name="arrow-up-circle" size={15} color={colors.danger} />
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  Saiu
                </Txt>
              </View>
              <Txt variant="numeric" color={colors.danger}>
                {money(resumo.saidas)}
              </Txt>
            </View>
          </View>

          {/* A barra de progresso saiu daqui.
              Uma barra que ENCHE conforme você gasta transforma gasto em
              progresso: cheia parece concluído, e o mês em que sobrou dinheiro
              parecia mês incompleto. É o incentivo ao contrário num app cujo
              ponto é sobrar. O que fica é a frase, e ela fala do que SOBROU —
              mais o peso dos fixos, que é compromisso já assumido e por isso
              vale como aviso. */}
          {resumo.entradas > 0 && (
            <Txt variant="caption" color={colors.onSurfaceVariant} style={styles.sobra}>
              {resumo.saldo >= 0
                ? `Sobraram ${money(resumo.saldo)} do que entrou este mês.`
                : `Os gastos passaram o que entrou em ${money(-resumo.saldo)}.`}
              {resumo.fixos > 0
                ? ` Só os fixos já pegam ${Math.round((resumo.fixos / resumo.entradas) * 100)}%.`
                : ''}
            </Txt>
          )}
        </Card>

        {data.resumo.length > 0 && (
          <>
            <SectionLabel
              right={
                <Pressable
                  onPress={() => navigation.navigate('Grafico', { mes })}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir gráficos em tela cheia"
                  style={styles.expandir}
                >
                  <Txt variant="caption" color={colors.primaryText}>
                    Ver detalhe
                  </Txt>
                  <Ionicons name="expand-outline" size={14} color={colors.primary} />
                </Pressable>
              }
            >
              Evolução
            </SectionLabel>
            <Card>
              <GraficoSeisMeses dados={data.resumo} mesAtivo={mes} onSelecionar={(m) => trocarMesAnimado(setMes, m)} />
            </Card>
          </>
        )}

        <Button
          label="Baixar resumo"
          icon="download-outline"
          variant="secondary"
          onPress={() => setBaixando(true)}
        />

        <View style={styles.acoes}>
          <Button
            label="Entrada"
            icon="add"
            variant="secondary"
            onPress={() => setNovo('entrada')}
            style={styles.flex}
          />
          <Button label="Gasto" icon="add" onPress={() => setNovo('saida')} style={styles.flex} />
        </View>

        {/* Mercado: a lista do que falta comprar e a leitura do cupom.
            
            Era um botão só, "Gasto pelo QR code", e a lista de compras morava
            na aba Mais — duas metades da mesma compra em lugares diferentes.
            O cupom continua fazendo o que fazia: lê o QR, busca os itens na
            Receita e grava o gasto sem digitar valor nem nome da loja. */}
        <Button
          label="Mercado"
          icon="basket-outline"
          variant="secondary"
          full
          onPress={() => navigation.navigate('Mercado')}
        />

        <Card padded={false}>
          <Pressable
            style={({ pressed }) => [styles.patrimonioRow, pressed && { backgroundColor: colors.surfaceHigh }]}
            onPress={() => navigation.navigate('Patrimonio')}
            accessibilityRole="button"
            accessibilityLabel="Abrir patrimônio"
          >
            <IconBadge icon="home" size={38} />
            <View style={styles.flex}>
              <Txt variant="bodyMedium">Patrimônio</Txt>
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                Casa, moto e outros bens
              </Txt>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceMuted} />
          </Pressable>

          {/* Wishlist perdeu a aba "Mais" e veio pra cá, ao lado do
              patrimônio: o que você tem e o que você quer ter são a mesma
              conversa, e as duas são sobre dinheiro. */}
          <View style={styles.divisorLinha} />
          <Pressable
            style={({ pressed }) => [styles.patrimonioRow, pressed && { backgroundColor: colors.surfaceHigh }]}
            onPress={() => navigation.navigate('Wishlist')}
            accessibilityRole="button"
            accessibilityLabel="Abrir wishlist"
          >
            <IconBadge icon="bookmark" size={38} />
            <View style={styles.flex}>
              <Txt variant="bodyMedium">Wishlist</Txt>
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                O que quero comprar
              </Txt>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceMuted} />
          </Pressable>
        </Card>

        {/* ------------------------------------------------ investimentos */}
        <SectionLabel
          right={
            <View style={styles.cabecalhoInvest}>
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                {data.investments.length} {data.investments.length === 1 ? 'posição' : 'posições'}
              </Txt>
              <Pressable
                onPress={novoInvestimento}
                hitSlop={10}
                style={({ pressed }) => [styles.botaoMais, pressed && { opacity: 0.7 }]}
                accessibilityRole="button"
                accessibilityLabel="Novo investimento"
              >
                <Ionicons name="add" size={20} color={colors.onPrimary} />
              </Pressable>
            </View>
          }
        >
          Investimentos
        </SectionLabel>

        <Card>
          <View style={styles.investHead}>
            <IconBadge icon="trending-up" size={38} />
            <View style={styles.flex}>
              <Txt variant="numericLarge">{money(resumo.investido)}</Txt>
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                {/* A proporção também entrega o valor (sabendo o salário), então
                    some junto quando os valores estão ocultos. */}
                {resumo.entradas > 0 && !valoresOcultos
                  ? `${(resumo.investido / resumo.entradas).toFixed(1).replace('.', ',')}x o que entra por mês`
                  : 'total aplicado'}
              </Txt>
              {resumo.rendeu > 0 && (
                <Txt variant="caption" color={colors.success}>
                  + {money(resumo.rendeu)} rendidos, já com o IR descontado
                </Txt>
              )}
            </View>
          </View>

          {data.investments.length > 0 && <View style={styles.divisorH} />}

          {data.investments.map((inv, i) => (
            <Pressable
              key={inv.id}
              onPress={() => editarInvestimento(inv)}
              accessibilityRole="button"
              accessibilityLabel={`Editar ${inv.institution}`}
              style={[styles.investRow, i > 0 && styles.investRowSep]}
            >
              <View style={styles.flex}>
                <Txt variant="bodyMedium">{inv.institution}</Txt>
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  {inv.product}
                  {inv.rate ? ` · ${inv.rate}` : ''}
                </Txt>
              </View>
              <View style={styles.investValor}>
                <Txt variant="numeric" color={colors.onSurfaceVariant}>
                  {money(inv.amount)}
                </Txt>
                {/* Rendimento LÍQUIDO: o bruto anima e some no imposto. */}
                {inv.rendimento && inv.rendimento.liquido > 0 && (
                  <Txt variant="caption" color={colors.success}>
                    + {money(inv.rendimento.liquido)}
                  </Txt>
                )}
              </View>
              <Ionicons name="chevron-forward" size={14} color={colors.onSurfaceMuted} />
            </Pressable>
          ))}
        </Card>

        {/* Um seletor só, pras duas listas: entradas e gastos ordenados de
            jeitos diferentes obrigariam a reler cada uma com uma regra. */}
        <View style={styles.ordem}>
          <Txt variant="caption" color={colors.onSurfaceMuted}>
            Ordenar por
          </Txt>
          <Chip label="Valor" selected={ordem === 'valor'} onPress={() => setOrdem('valor')} />
          <Chip label="Data" selected={ordem === 'data'} onPress={() => setOrdem('data')} />
        </View>

        {/* ----------------------------------------------------- entradas */}
        <SectionLabel
          right={
            <Txt variant="caption" color={colors.success}>
              {money(resumo.entradas)}
            </Txt>
          }
        >
          Entradas
        </SectionLabel>
        <Card padded={false}>
          {data.incomes.length === 0 ? (
            <View style={{ padding: spacing.lg }}>
              <EmptyState icon="wallet-outline" title="Nenhuma entrada no mês" />
            </View>
          ) : (
            ordenar(data.incomes).map((inc, i) => (
              <View key={inc.id}>
                {i > 0 && <View style={styles.divisorH} />}
                <Pressable
                  style={({ pressed }) => [styles.linha, pressed && { backgroundColor: colors.surfaceHigh }]}
                  onPress={() => editarEntrada(inc)}
                  accessibilityRole="button"
                  accessibilityLabel={`Editar ${inc.desc}`}
                >
                  <IconBadge icon="arrow-down" color={colors.green} size={34} />
                  <View style={styles.flex}>
                    <Txt variant="bodyMedium" numberOfLines={1}>
                      {inc.desc}
                    </Txt>
                    {inc.recurring && (
                      <Txt variant="caption" color={colors.onSurfaceMuted}>
                        todo mês
                      </Txt>
                    )}
                  </View>
                  <Txt variant="numeric" color={colors.success}>
                    {money(inc.amount)}
                  </Txt>
                  <Pressable
                    onPress={() => excluir({ kind: 'entrada', id: inc.id }, inc.desc)}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel={`Excluir ${inc.desc}`}
                  >
                    <Ionicons name="trash-outline" size={18} color={colors.onSurfaceMuted} />
                  </Pressable>
                </Pressable>
              </View>
            ))
          )}
        </Card>

        {/* ------------------------------------------------------- saídas */}
        {porGrupo.map((g) => (
          <View key={g.titulo} style={styles.grupo}>
            <SectionLabel
              right={
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  {money(g.itens.reduce((s, e) => s + e.amount, 0))}
                </Txt>
              }
            >
              {g.titulo}
            </SectionLabel>
            <Card padded={false}>
              {g.itens.length === 0 ? (
                <View style={{ padding: spacing.lg }}>
                  <EmptyState icon="receipt-outline" title={`Sem gastos ${g.titulo.toLowerCase()}`} />
                </View>
              ) : (
                g.itens.map((e, i) => (
                  <View key={e.id}>
                    {i > 0 && <View style={styles.divisorH} />}
                    {/* A linha inteira edita — antes só o nome, e quem tocava
                        no valor ou no ícone achava que não dava pra editar. */}
                    <Pressable
                      style={({ pressed }) => [styles.linha, pressed && { backgroundColor: colors.surfaceHigh }]}
                      onPress={() => editarGasto(e)}
                      accessibilityRole="button"
                      accessibilityLabel={`Editar ${e.desc}`}
                    >
                      <IconBadge
                        // Seta pra cima = saiu dinheiro. O carrinho dizia
                        // "compra de mercado", e gasto variável é qualquer
                        // coisa — gasolina, cinema, remédio.
                        icon={e.recurring ? 'repeat' : 'arrow-up'}
                        color={g.cor}
                        size={34}
                      />
                      <View style={styles.flex}>
                        <Txt variant="bodyMedium" numberOfLines={1}>
                          {e.desc}
                        </Txt>
                        <Txt variant="caption" color={colors.onSurfaceMuted}>
                          {e.recurring ? 'todo mês' : e.date.split('-').reverse().slice(0, 2).join('/')}
                        </Txt>
                      </View>
                      <Txt variant="numeric" color={colors.onSurfaceVariant}>
                        {money(e.amount)}
                      </Txt>
                      <Pressable
                        onPress={() => excluir({ kind: 'saida', id: e.id }, e.desc)}
                        hitSlop={12}
                        accessibilityRole="button"
                        accessibilityLabel={`Excluir ${e.desc}`}
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.onSurfaceMuted} />
                      </Pressable>
                    </Pressable>
                  </View>
                ))
              )}
            </Card>
          </View>
        ))}
      </Screen>
      <BaixarResumo mes={mes} visivel={baixando} aoFechar={() => setBaixando(false)} />

      <EditarValor
        key={editando?.titulo ?? 'fechado'}
        titulo={editando?.titulo ?? ''}
        campos={editando?.campos ?? null}
        onFechar={() => setEditando(null)}
        onSalvar={async (v) => {
          await editando?.salvar(v);
        }}
        onExcluir={editando?.excluir}
      />

      <LancamentoSheet
        key={novo ?? 'fechado'}
        kind={novo}
        onClose={() => setNovo(null)}
        onSalvo={reload}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
function LancamentoSheet({
  kind,
  onClose,
  onSalvo,
}: {
  kind: 'entrada' | 'saida' | null;
  onClose: () => void;
  onSalvo: () => void;
}) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const teclado = useAlturaTeclado();
  const [desc, setDesc] = useState('');
  const [valor, setValor] = useState('');
  const [tipo, setTipo] = useState<ExpenseType>('variavel');
  const [recorrente, setRecorrente] = useState(false);
  const [salvando, setSalvando] = useState(false);
  // Quando foi: lançar depois do dia também é lançar (gasto retroativo).
  const [quando, setQuando] = useState<'hoje' | 'ontem' | 'outro'>('hoje');
  const [outroDia, setOutroDia] = useState('');

  async function salvar() {
    // aceita "1.234,56" e "1234.56"
    const amount = parseFloat(valor.replace(/\./g, '').replace(',', '.'));
    if (!desc.trim() || !Number.isFinite(amount) || amount <= 0) {
      Alert.alert('Faltou preencher', 'Informe uma descrição e um valor maior que zero.');
      return;
    }
    // "25/09" é o 25/09 mais recente — a mesma regra do comando de voz.
    const date =
      quando === 'hoje'
        ? todayISO()
        : quando === 'ontem'
          ? addDays(todayISO(), -1)
          : extrairDataPassada(/^\d{1,2}$/.test(outroDia.trim()) ? `dia ${outroDia.trim()}` : outroDia.trim()).date;
    if (!date) {
      Alert.alert('Data não entendida', 'Escreva o dia como 25/09 (ou 25/09/2026).');
      return;
    }
    setSalvando(true);
    try {
      if (kind === 'entrada') {
        await createIncome({ desc: desc.trim(), amount, date, recurring: recorrente });
      } else {
        await createExpense({
          desc: desc.trim(),
          amount,
          type: tipo,
          date,
          recurring: recorrente,
        });
      }
      onClose();
      onSalvo();
    } catch (e) {
      Alert.alert('Não consegui salvar', e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  const entrada = kind === 'entrada';

  return (
    <Modal visible={kind !== null} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fechar" />
      <View style={[styles.sheet, { paddingBottom: teclado + spacing.xxl }]}>
        <View style={styles.grabber} />
        <Txt variant="title">{entrada ? 'Nova entrada' : 'Novo gasto'}</Txt>

        <Input
          label="Descrição"
          placeholder={entrada ? 'Ex.: Freela' : 'Ex.: Mercado'}
          value={desc}
          onChangeText={setDesc}
          autoFocus
        />
        <Input label="Valor (R$)" placeholder="0,00" value={valor} onChangeText={setValor} keyboardType="decimal-pad" />

        <View style={styles.chips}>
          {(
            [
              ['hoje', 'Hoje'],
              ['ontem', 'Ontem'],
              ['outro', 'Outro dia'],
            ] as const
          ).map(([q, rotulo]) => (
            <Chip key={q} label={rotulo} selected={quando === q} onPress={() => setQuando(q)} />
          ))}
        </View>
        {quando === 'outro' && (
          <Input
            label="Dia"
            placeholder="25/09"
            value={outroDia}
            onChangeText={setOutroDia}
            keyboardType="numbers-and-punctuation"
            autoFocus
          />
        )}

        {!entrada && (
          <View style={styles.chips}>
            {(['variavel', 'fixo'] as ExpenseType[]).map((t) => (
              <Chip
                key={t}
                label={t === 'fixo' ? 'Fixo' : 'Variável'}
                selected={tipo === t}
                onPress={() => setTipo(t)}
              />
            ))}
          </View>
        )}

        <Pressable
          onPress={() => setRecorrente((r) => !r)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: recorrente }}
          style={styles.recorrente}
        >
          <Ionicons
            name={recorrente ? 'checkbox' : 'square-outline'}
            size={22}
            color={recorrente ? colors.primary : colors.onSurfaceMuted}
          />
          <View style={styles.flex}>
            <Txt variant="bodyMedium">Repete todo mês</Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              Aparece nos próximos meses sem você redigitar
            </Txt>
          </View>
        </Pressable>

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
  mesTitulo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  mesNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fluxo: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.lg },
  fluxoItem: { flex: 1, gap: 2 },
  ordem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  divisorLinha: { height: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant },
  sobra: { marginTop: spacing.lg },
  fluxoLabel: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  divisorV: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.outlineVariant },
  divisorH: { height: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant },
  acoes: { flexDirection: 'row', gap: spacing.md },
  investHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
  cabecalhoInvest: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  // O "+" de novo investimento: quadrado de cantos arredondados (não
  // círculo), laranja = ação.
  botaoMais: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  investRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  expandir: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  investValor: { alignItems: 'flex-end' },
  investRowSep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
  grupo: { gap: spacing.sm },
  patrimonioRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  backdrop: { flex: 1, backgroundColor: colors.scrim },
  sheet: {
    backgroundColor: colors.surfaceHighest,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    padding: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.outline, alignSelf: 'center' },
  chips: { flexDirection: 'row', gap: spacing.sm },
  recorrente: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});

import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Txt } from './Txt';
import { Card } from './Card';
import { Input } from './Input';
import { Button } from './Button';
import { BotaoMicrofone } from './BotaoMicrofone';
import { descrever, interpretar, type Intencao } from '../lib/comandoVoz';
import {
  createEvent,
  createExpense,
  createIncome,
  createInvestment,
  createNote,
  createTask,
  criarParcelado,
  deleteEvent,
  deleteExpense,
  deleteIncome,
  deleteNote,
  deleteTask,
  getEvents,
  getExpenses,
  getIncomes,
  getNotes,
  getTasks,
} from '../data/api';
import { avisarNaBarra, type AbaDaBarra } from '../data/avisoNaBarra';
import { acharParaRemover } from '../lib/remocao';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { addDays, money, todayISO } from '../lib/date';
import { Alerta as Alert } from './Dialogo';

// Exemplos com valores redondos e inventados de propósito. Antes havia aqui
// "recebi 3800 de salário" — o salário real do Gastão virado placeholder de
// interface, que aparece em todo print da tela.
// Três, curtos e numa linha só: antes eram cinco frases longas que ocupavam
// mais espaço que o próprio campo.
const EXEMPLOS = ['gastei 20 no mercado', 'nova tarefa', 'anotar ideia'];

interface Props {
  onCriado: () => void;
}

/**
 * Executa um comando já entendido (criar, lançar ou tirar). Usado pelo
 * ComandoRapido e pelo microfone grande da Home. `aoTerminar` roda depois que
 * deu certo (limpar o texto, recarregar a tela).
 */
export function useComando(aoTerminar: () => void) {
  const [salvando, setSalvando] = useState(false);

  // "Tirar …": acha o item, pergunta antes (apagar é sem volta) e, se
  // confirmar, apaga e a barra mostra o −1 vermelho na aba de onde saiu.
  async function remover(i: Extract<Intencao, { tipo: 'remover' }>) {
    type Achado = { rotulo: string; apagar: () => Promise<void>; aba: AbaDaBarra };
    const mes = todayISO().slice(0, 7);
    const mesPassado = addDays(`${mes}-01`, -1).slice(0, 7);
    const dia = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');

    const procurar: Record<string, () => Promise<Achado | null>> = {
      gasto: async () => {
        const lista = [...(await getExpenses(mes)), ...(await getExpenses(mesPassado).catch(() => []))];
        const e = acharParaRemover(lista.map((x) => ({ ...x, nome: x.desc, recencia: x.date, valor: x.amount })), i.busca, i.valor);
        return e && { rotulo: `o gasto "${e.desc}" de ${money(e.amount)} (${dia(e.date)})`, apagar: () => deleteExpense(e.id), aba: 'Financeiro' };
      },
      entrada: async () => {
        const lista = [...(await getIncomes(mes)), ...(await getIncomes(mesPassado).catch(() => []))];
        const e = acharParaRemover(lista.map((x) => ({ ...x, nome: x.desc, recencia: x.date, valor: x.amount })), i.busca, i.valor);
        return e && { rotulo: `a entrada "${e.desc}" de ${money(e.amount)} (${dia(e.date)})`, apagar: () => deleteIncome(e.id), aba: 'Financeiro' };
      },
      tarefa: async () => {
        const e = acharParaRemover((await getTasks()).map((x) => ({ ...x, nome: x.title, recencia: x.id })), i.busca, null);
        return e && { rotulo: `a tarefa "${e.title}"`, apagar: () => deleteTask(e.id), aba: 'Tarefas' };
      },
      nota: async () => {
        const e = acharParaRemover((await getNotes()).map((x) => ({ ...x, nome: x.title, recencia: x.updatedAt })), i.busca, null);
        return e && { rotulo: `a nota "${e.title}"`, apagar: () => deleteNote(e.id), aba: 'Tarefas' };
      },
      compromisso: async () => {
        const e = acharParaRemover((await getEvents()).map((x) => ({ ...x, nome: x.title, recencia: x.date })), i.busca, null);
        return e && { rotulo: `o compromisso "${e.title}" (${dia(e.date)})`, apagar: () => deleteEvent(e.id), aba: 'Tarefas' };
      },
    };
    // Sem dizer o quê: com valor, é dinheiro (gasto, depois entrada); sem
    // valor, procura em tudo.
    const ordem = i.alvo ? [i.alvo] : i.valor !== null ? ['gasto', 'entrada'] : ['gasto', 'entrada', 'tarefa', 'nota', 'compromisso'];
    let achado: Achado | null = null;
    for (const alvo of ordem) {
      achado = await procurar[alvo]();
      if (achado) break;
    }
    if (!achado) {
      Alert.alert('Não achei', `Nada com ${i.busca ? `"${i.busca}"` : 'esse valor'} pra tirar. Confira o nome ou o valor.`);
      return;
    }
    const alvoAchado = achado;
    Alert.alert('Tirar?', `Apagar ${alvoAchado.rotulo}? Não tem como desfazer.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Tirar',
        style: 'destructive',
        onPress: async () => {
          try {
            await alvoAchado.apagar();
            avisarNaBarra(alvoAchado.aba, -1);
            aoTerminar();
          } catch (e) {
            Alert.alert('Não consegui tirar', e instanceof Error ? e.message : 'Tente de novo.');
          }
        },
      },
    ]);
  }

  async function executar(i: Intencao) {
    setSalvando(true);
    try {
      if (i.tipo === 'remover') {
        await remover(i);
        return;
      }
      switch (i.tipo) {
        case 'tarefa':
          await createTask({ title: i.titulo, category: i.categoria, dueDate: i.dueDate });
          break;
        case 'gasto':
          if (i.parcelas) {
            // Compra parcelada vira um gasto POR VENCIMENTO, não um só. Assim
            // cada mês sabe o que tem a pagar, e o gráfico de evolução mostra
            // a dívida esticada em vez de um pico só no mês da compra.
            await criarParcelado({
              desc: i.desc,
              valor: i.valor,
              parcelas: i.parcelas.total,
              atual: i.parcelas.atual,
              periodo: i.parcelas.periodo,
              primeiraData: i.date ?? todayISO(),
            });
          } else {
            await createExpense({
              desc: i.desc,
              amount: i.valor,
              type: i.fixo ? 'fixo' : 'variavel',
              // A data que a frase disse ("ontem", "amanhã"); sem ela, hoje.
              date: i.date ?? todayISO(),
              recurring: i.fixo,
            });
          }
          break;
        case 'entrada':
          await createIncome({ desc: i.desc, amount: i.valor, date: i.date ?? todayISO(), recurring: false });
          break;
        case 'investimento':
          // Banco não dito: fica "Não informado" — dá pra corrigir tocando no
          // investimento no Financeiro.
          await createInvestment({
            institution: i.instituicao ?? 'Não informado',
            product: i.produto,
            rate: i.taxa,
            amount: i.valor,
            appliedAt: i.date ?? todayISO(),
            rendimento: null,
          });
          break;
        case 'nota':
          await createNote({ title: i.titulo, category: 'pessoal', content: '' });
          break;
        case 'evento':
          await createEvent({ title: i.titulo, type: 'pessoal', date: i.date, time: i.time, repeat: 'nenhum' });
          break;
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      aoTerminar();
    } catch (e) {
      Alert.alert('Não consegui criar', e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  return { executar, salvando };
}

// O microfone do teclado do celular já faz voz->texto de graça e offline.
// Então o campo aceita ditado hoje, em qualquer build. O botão de microfone
// dedicado (um toque só) exige módulo nativo, que não roda no Expo Go — entra
// quando o APK existir.
export function ComandoRapido({ onCriado }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [texto, setTexto] = useState('');
  const intencao = texto.trim() ? interpretar(texto) : null;
  const { executar, salvando } = useComando(() => {
    setTexto('');
    onCriado();
  });

  return (
    <Card>
      <View style={styles.cabecalho}>
        <Ionicons name="mic-outline" size={18} color={colors.onSurfaceVariant} />
        <Txt variant="subheading">Comando rápido</Txt>
      </View>
      <View style={{ height: spacing.md }} />

      <View style={styles.entrada}>
        <Input
          flexible
          placeholder="toque no microfone e fale"
          value={texto}
          onChangeText={setTexto}
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={() => intencao && executar(intencao)}
          returnKeyType="done"
        />
        <BotaoMicrofone onTexto={(t) => setTexto(t)} />
      </View>

      {/* Confirma ANTES de gravar: comando falado erra, e criar errado em
          silêncio seria pior que pedir um toque a mais. */}
      {texto.trim().length > 0 && (
        <View style={styles.previa}>
          {intencao ? (
            <>
              <View style={styles.previaLinha}>
                <Ionicons
                  name={intencao.tipo === 'remover' ? 'remove-circle' : 'checkmark-circle'}
                  size={16}
                  color={intencao.tipo === 'remover' ? colors.danger : colors.success}
                />
                <Txt variant="callout" color={colors.onSurfaceVariant} style={styles.flex}>
                  {descrever(intencao)}
                </Txt>
              </View>
              <Button
                label={intencao.tipo === 'remover' ? 'Tirar' : 'Criar'}
                variant={intencao.tipo === 'remover' ? 'danger' : 'primary'}
                loading={salvando}
                full
                onPress={() => executar(intencao)}
                style={{ marginTop: spacing.md }}
              />
            </>
          ) : (
            <View style={styles.previaLinha}>
              <Ionicons name="help-circle-outline" size={16} color={colors.warning} />
              <Txt variant="callout" color={colors.onSurfaceMuted} style={styles.flex}>
                Não entendi. Comece com: gastei, recebi, nova tarefa, anotar, agendar ou tirar.
              </Txt>
            </View>
          )}
        </View>
      )}

      {texto.trim().length === 0 && (
        <View style={styles.exemplos}>
          {EXEMPLOS.map((ex) => (
            <Pressable
              key={ex}
              onPress={() => setTexto(ex)}
              accessibilityRole="button"
              accessibilityLabel={`Usar exemplo: ${ex}`}
              style={styles.exemplo}
            >
              <Txt variant="caption" color={colors.onSurfaceVariant}>
                {ex}
              </Txt>
            </Pressable>
          ))}
        </View>
      )}
    </Card>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  flex: { flex: 1 },
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  entrada: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  previa: { marginTop: spacing.md },
  previaLinha: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  exemplos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm },
  exemplo: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceHigh,
  },
});

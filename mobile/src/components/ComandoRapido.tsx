import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { avisarLancamento } from '../data/avisoFinanceiro';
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
  createNote,
  createTask,
  criarParcelado,
} from '../data/api';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { todayISO } from '../lib/date';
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

// O microfone do teclado do celular já faz voz->texto de graça e offline.
// Então o campo aceita ditado hoje, em qualquer build. O botão de microfone
// dedicado (um toque só) exige módulo nativo, que não roda no Expo Go — entra
// quando o APK existir.
export function ComandoRapido({ onCriado }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [texto, setTexto] = useState('');
  const [salvando, setSalvando] = useState(false);
  const intencao = texto.trim() ? interpretar(texto) : null;

  async function executar(i: Intencao) {
    setSalvando(true);
    try {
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
          avisarLancamento();
          break;
        case 'entrada':
          await createIncome({ desc: i.desc, amount: i.valor, date: i.date ?? todayISO(), recurring: false });
          avisarLancamento();
          break;
        case 'nota':
          await createNote({ title: i.titulo, category: 'pessoal', content: '' });
          break;
        case 'evento':
          await createEvent({ title: i.titulo, type: 'pessoal', date: i.date, time: i.time, repeat: 'nenhum' });
          break;
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setTexto('');
      onCriado();
    } catch (e) {
      Alert.alert('Não consegui criar', e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Card>
      <View style={styles.cabecalho}>
        <Ionicons name="mic-outline" size={18} color={colors.onSurfaceVariant} />
        <Txt variant="subheading">Comando rápido</Txt>
      </View>
      <Txt variant="caption" color={colors.onSurfaceMuted} style={{ marginBottom: spacing.md }}>
        Toque no microfone e fale, ou digite.
      </Txt>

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
                <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                <Txt variant="callout" color={colors.onSurfaceVariant} style={styles.flex}>
                  {descrever(intencao)}
                </Txt>
              </View>
              <Button
                label="Criar"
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
                Não entendi. Comece com: gastei, recebi, nova tarefa, anotar ou agendar.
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

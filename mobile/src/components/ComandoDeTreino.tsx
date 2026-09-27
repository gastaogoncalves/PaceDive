import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { Card } from './Card';
import { Input } from './Input';
import { Button } from './Button';
import { BotaoMicrofone } from './BotaoMicrofone';
import { descreverExercicio, interpretarExercicio } from '../lib/comandoTreino';
import { spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import type { WorkoutDay } from '../data/types';

// Montar o treino falando.
//
// Mesmo botão de microfone do Comando rápido da Home (`BotaoMicrofone`, voz→
// texto no próprio aparelho): um toque e fala. Antes era o microfone do
// teclado, e o dono pediu igual à Home.
//
// "supino reto quatro séries de doze" vira exercício, e a confirmação aparece
// ANTES de gravar: comando de voz erra, e errar calado é o que faria a
// pessoa desistir dele.

const EXEMPLOS = [
  'supino reto 4 séries de 12',
  'agachamento 3 de 15 com 40 quilos',
  'tirar rosca direta',
];

interface Props {
  day: WorkoutDay;
  /** Devolve o que foi entendido. A tela decide se adiciona ou remove. */
  onExercicio: (frase: string) => Promise<void>;
}

export function ComandoDeTreino({ day, onExercicio }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [texto, setTexto] = useState('');
  const [salvando, setSalvando] = useState(false);

  const entendido = texto.trim() ? interpretarExercicio(texto) : null;

  async function enviar() {
    if (!entendido) return;
    setSalvando(true);
    try {
      await onExercicio(texto);
      setTexto('');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Card>
      <View style={styles.titulo}>
        <Ionicons name="mic-outline" size={18} color={colors.onSurfaceVariant} />
        <Txt variant="subheading">Falar o exercício</Txt>
      </View>

      <Txt variant="caption" color={colors.onSurfaceMuted} style={{ marginBottom: spacing.md }}>
        Toque no microfone e fale, ou digite. Vai para o treino de {day === 'livre' ? 'hoje' : day}.
      </Txt>

      <View style={styles.entrada}>
        <Input
          flexible
          value={texto}
          onChangeText={setTexto}
          placeholder="toque no microfone e fale"
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={enviar}
          returnKeyType="done"
        />
        <BotaoMicrofone onTexto={(t) => setTexto(t)} />
      </View>

      {/* O que a frase virou, antes de virar. A altura é fixa pra lista não
          pular a cada letra digitada. */}
      <View style={styles.leitura}>
        {entendido ? (
          <Txt variant="bodyMedium" color={entendido.remover ? colors.danger : colors.primaryText}>
            {descreverExercicio(entendido)}
          </Txt>
        ) : (
          <Txt variant="caption" color={colors.onSurfaceMuted}>
            {texto.trim() ? 'Não entendi — diga o nome e as séries.' : EXEMPLOS.join(' · ')}
          </Txt>
        )}
      </View>

      <Button
        label={entendido?.remover ? 'Remover' : 'Adicionar'}
        icon={entendido?.remover ? 'trash-outline' : 'add'}
        full
        disabled={!entendido}
        loading={salvando}
        onPress={enviar}
      />
    </Card>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    titulo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    entrada: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
    leitura: { minHeight: 40, justifyContent: 'center', marginVertical: spacing.sm },
  });

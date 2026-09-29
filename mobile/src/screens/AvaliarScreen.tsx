import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Button, Card, Input, Screen, Txt, avisar } from '../components';
import { getAvaliacao, salvarAvaliacao } from '../data/api';
import { spacing, touch, useCores } from '../theme';
import { MOLA } from '../lib/movimento';

// Perfil → Avaliar o app: 5 estrelas LARANJA (o amarelo do protótipo é âmbar,
// que o dono já recusou). Tocar na estrela N enche da 1 até a N; cada uma
// entra de 0,4× girada −30° até o normal (460 ms, mola), 60 ms depois da
// anterior. Tocar de novo refaz. Aprovado na prévia do dono.

const TEXTOS = ['Ruim', 'Pode melhorar', 'Bom', 'Muito bom', 'Incrível'];

export function AvaliarScreen() {
  const colors = useCores();
  const navigation = useNavigation();
  const [nota, setNota] = useState(0);
  const [comentario, setComentario] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const escalas = useRef([0, 1, 2, 3, 4].map(() => new Animated.Value(1))).current;

  useEffect(() => {
    getAvaliacao()
      .then((a) => {
        if (!a) return;
        setNota(a.estrelas);
        setComentario(a.comentario);
      })
      .catch(() => {});
  }, []);

  function avaliar(n: number) {
    setNota(n);
    escalas.forEach((e, i) => {
      if (i >= n) return;
      e.setValue(0);
      Animated.timing(e, { toValue: 1, duration: 460, delay: 60 * i, easing: MOLA, useNativeDriver: true }).start();
    });
  }

  async function enviar() {
    setErro(null);
    setSalvando(true);
    try {
      await salvarAvaliacao(nota, comentario);
      avisar('Avaliação enviada · obrigado!');
      navigation.goBack();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui enviar. Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Screen>
      <Card style={s.cartao}>
        <Txt variant="subheading" center color={colors.onSurfaceVariant}>
          O que está achando do PaceDive?
        </Txt>
        <View style={s.estrelas} accessibilityRole="radiogroup">
          {[1, 2, 3, 4, 5].map((n, i) => {
            const cheia = n <= nota;
            return (
              <Pressable
                key={n}
                onPress={() => avaliar(n)}
                style={s.estrela}
                accessibilityRole="radio"
                accessibilityState={{ checked: n === nota }}
                accessibilityLabel={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`}
              >
                <Animated.View
                  style={{
                    transform: [
                      { scale: escalas[i].interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                      { rotate: escalas[i].interpolate({ inputRange: [0, 1], outputRange: ['-30deg', '0deg'] }) },
                    ],
                  }}
                >
                  <Ionicons name={cheia ? 'star' : 'star-outline'} size={38} color={cheia ? colors.primary : colors.outline} />
                </Animated.View>
              </Pressable>
            );
          })}
        </View>
        <Txt variant="title" center accessibilityLiveRegion="polite">
          {nota ? TEXTOS[nota - 1] : ' '}
        </Txt>
      </Card>

      <Input
        label="Quer contar mais? (opcional)"
        value={comentario}
        onChangeText={setComentario}
        placeholder="O que falta, o que você mais usa…"
        multiline
        maxLength={500}
      />

      {erro && (
        <Txt variant="caption" color={colors.danger}>
          {erro}
        </Txt>
      )}
      <Button label="Enviar avaliação" full disabled={nota === 0 || salvando} onPress={enviar} />
    </Screen>
  );
}

const s = StyleSheet.create({
    cartao: { gap: spacing.md, alignItems: 'center', paddingVertical: spacing.xl },
    estrelas: { flexDirection: 'row', gap: spacing.xs },
    estrela: { width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' },
  });

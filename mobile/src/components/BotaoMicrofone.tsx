import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';
import { radius, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { comAlfa } from '../theme/tonal';
import { Alerta as Alert } from './Dialogo';
import { marcarOuvindo, marcarVolume, volumeDaFala } from '../data/ouvindo';

interface Props {
  /** Chamado a cada trecho reconhecido, inclusive parcial enquanto você fala. */
  onTexto: (texto: string, final: boolean) => void;
  /** O botão grande e laranja do meio da Home (2.65.0). */
  grande?: boolean;
}

// Reconhecimento roda NO APARELHO (SpeechRecognizer do Android). Não sobe áudio
// pra servidor nenhum, não custa nada e funciona sem internet quando o idioma
// está baixado. Antes aqui havia só um ícone de microfone decorativo — que
// parecia botão e não era, o que é pior do que não ter ícone.
export function BotaoMicrofone({ onTexto, grande }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [ouvindo, setOuvindo] = useState(false);
  const pulso = useRef(new Animated.Value(1)).current;

  useSpeechRecognitionEvent('start', () => setOuvindo(true));
  useSpeechRecognitionEvent('end', () => {
    setOuvindo(false);
    marcarVolume(0);
  });
  // o volume da fala acende a borda que brilha (2.66.2)
  useSpeechRecognitionEvent('volumechange', (e) => marcarVolume(volumeDaFala(e.value)));
  useSpeechRecognitionEvent('result', (e) => {
    const texto = e.results?.[0]?.transcript ?? '';
    if (texto) onTexto(texto, !!e.isFinal);
  });
  useSpeechRecognitionEvent('error', (e) => {
    setOuvindo(false);
    // "no-speech" é só silêncio: não vale um alerta na cara do usuário
    if (e.error === 'no-speech' || e.error === 'aborted') return;
    Alert.alert('Microfone', `Não consegui ouvir (${e.error}). Tente digitar.`);
  });

  // conta pro resto do app (a borda que brilha da Home)
  useEffect(() => {
    marcarOuvindo(ouvindo);
  }, [ouvindo]);
  useEffect(() => () => marcarOuvindo(false), []);

  // pulsa enquanto grava, pra ficar claro que está ouvindo
  useEffect(() => {
    if (!ouvindo) {
      pulso.setValue(1);
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulso, { toValue: 1.18, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulso, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [ouvindo, pulso]);

  async function alternar() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    if (ouvindo) {
      ExpoSpeechRecognitionModule.stop();
      return;
    }

    const permissao = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!permissao.granted) {
      Alert.alert(
        'Microfone bloqueado',
        `Libere o microfone nas configurações do ${Platform.OS === 'web' ? 'navegador' : 'Android'} pra ditar. Você também pode digitar no campo.`,
      );
      return;
    }

    ExpoSpeechRecognitionModule.start({
      lang: 'pt-BR',
      interimResults: true, // mostra o texto enquanto você fala
      continuous: false, // para sozinho no fim da frase
      requiresOnDeviceRecognition: false,
      addsPunctuation: false,
      volumeChangeEventOptions: { enabled: true, intervalMillis: 80 },
    });
  }

  return (
    <Animated.View style={{ transform: [{ scale: pulso }] }}>
      <Pressable
        onPress={alternar}
        accessibilityRole="button"
        accessibilityLabel={ouvindo ? 'Parar gravação' : 'Falar o comando'}
        accessibilityState={{ busy: ouvindo }}
        style={({ pressed }) =>
          grande
            ? [styles.grande, pressed && { transform: [{ scale: 0.95 }] }]
            : [styles.botao, ouvindo && styles.ouvindo, pressed && { opacity: 0.8 }]
        }
      >
        <Ionicons
          name={ouvindo ? 'stop' : 'mic'}
          size={grande ? 34 : 22}
          color={grande || ouvindo ? colors.onPrimary : colors.primary}
        />
      </Pressable>
    </Animated.View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  botao: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ouvindo: { backgroundColor: colors.danger },
  grande: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: `0px 8px 20px ${comAlfa(colors.primary, 0.25)}`,
  },
});

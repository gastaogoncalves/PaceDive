import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions } from 'react-native';
import { useTema } from './TemaContext';

// A troca de tema como uma onda que se abre do dedo.
//
// O efeito que as pessoas conhecem (Telegram) tira um retrato da tela por
// código nativo e revela o tema novo por baixo dele. As bibliotecas prontas
// fazem assim — e é justamente por isso que não servem aqui: módulo nativo só
// entra num APK novo, e este app se atualiza por OTA.
//
// Sem o retrato, o caminho é o inverso e dá no mesmo: um círculo da cor do
// tema NOVO cresce do ponto tocado até cobrir a tela; com tudo coberto, o tema
// troca por baixo, invisível; e o círculo some, revelando a tela nova. O olho
// lê como uma onda de cor passando — que é o que a versão nativa também
// entrega, e sem dependência nenhuma.
//
// O raio vai até o canto MAIS DISTANTE do ponto tocado, senão o círculo termina
// antes de cobrir a tela e a troca aparece como um pisco.

const ABERTURA_MS = 420;
const SUMICO_MS = 260;

export function TransicaoDeTema() {
  const { revelacao, cobrir, terminar } = useTema();
  const { width, height } = useWindowDimensions();

  const escala = useRef(new Animated.Value(0)).current;
  const opacidade = useRef(new Animated.Value(1)).current;

  const raio = useMemo(() => {
    if (!revelacao) return 0;
    const { x, y } = revelacao;
    return Math.max(
      Math.hypot(x, y),
      Math.hypot(width - x, y),
      Math.hypot(x, height - y),
      Math.hypot(width - x, height - y),
    );
  }, [revelacao, width, height]);

  useEffect(() => {
    if (!revelacao) return;

    escala.setValue(0);
    opacidade.setValue(1);

    Animated.timing(escala, {
      toValue: 1,
      duration: ABERTURA_MS,
      // Sai rápido e desacelera no fim: é assim que coisa pesada se move, e é
      // o que faz a onda parecer um gesto em vez de um corte.
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;

      cobrir(); // a tela está toda coberta: troca o tema aqui, invisível

      Animated.timing(opacidade, {
        toValue: 0,
        duration: SUMICO_MS,
        // Um respiro antes de sumir: sem ele o React ainda está redesenhando
        // a tela nova quando o véu começa a abrir, e dá pra ver o meio da obra.
        delay: 90,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(() => terminar());
    });
  }, [revelacao, escala, opacidade, cobrir, terminar]);

  if (!revelacao) return null;

  return (
    <Animated.View
      // Sem `pointerEvents: none`: enquanto a onda passa, ela segura os toques.
      // Dois toques seguidos nos botões de tema reiniciariam a animação no meio.
      style={[
        StyleSheet.absoluteFill,
        styles.palco,
        { opacity: opacidade },
      ]}
    >
      <Animated.View
        style={{
          position: 'absolute',
          left: revelacao.x - raio,
          top: revelacao.y - raio,
          width: raio * 2,
          height: raio * 2,
          borderRadius: raio,
          backgroundColor: revelacao.cor,
          transform: [{ scale: escala }],
        }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // `overflow: hidden` impede que o círculo, que é maior que a tela, empurre
  // o layout em algum canto.
  palco: { overflow: 'hidden' },
});

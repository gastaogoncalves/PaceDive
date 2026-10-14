import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { SAIDA, ENTRA_E_SAI } from '../lib/movimento';
import { proximaViagem } from '../lib/bordaQueBrilha';
import { aoMudarOuvindo, aoMudarVolume, estaOuvindo } from '../data/ouvindo';

// A borda que brilha da Home (2.64.0, pedido do dono: "a borda que brilha,
// mas só dos lados" — opção B da prévia previas/home-exemplos.html, inspirada
// na Siri do iOS 18). Em cada lado, luzes laranja compridas sobem e descem
// sem parar; cada viagem é sorteada (lib/bordaQueBrilha.ts), então nunca se
// repete. Parado: calmo e fraco. Ouvindo (o microfone avisa por
// data/ouvindo.ts): corre, acende e engrossa. Tudo no motor nativo — o JS só
// sorteia a próxima viagem quando a anterior termina.

const LUZES_POR_LADO = 4;
/** Altura de desenho da luz, em fração da tela; o tamanho sorteado vira escala. */
const BASE = 0.6;
/** Largura da mancha de luz (a imagem já se apaga sozinha pra dentro). */
const LARGURA = 56;

// As luzes são IMAGENS de uma mancha macia (assets/brilho/luz.png: laranja
// que some devagar pra dentro e nas pontas), não barras com sombra — a 1ª
// versão (2.64.0) usava barrinhas com boxShadow e o dono via "as barras
// passando". Manchas grandes e sobrepostas se misturam num brilho só.
const LUZ = require('../../assets/brilho/luz.png');
const BORDA = require('../../assets/brilho/borda.png');

function Luz({ altura, lado, forca, voz }: { altura: number; lado: 'esq' | 'dir'; forca: Animated.Value; voz: Animated.Value }) {
  const inicio = useRef(Math.random()).current;
  const pos = useRef(new Animated.Value(inicio)).current;
  const brilho = useRef(new Animated.Value(0)).current;
  const escala = useRef(new Animated.Value(0.6)).current;
  const onde = useRef(inicio);

  useEffect(() => {
    let vivo = true;
    let atual: Animated.CompositeAnimation | null = null;
    const viajar = () => {
      if (!vivo) return;
      const v = proximaViagem(onde.current, estaOuvindo());
      onde.current = v.ate;
      atual = Animated.parallel([
        Animated.timing(pos, { toValue: v.ate, duration: v.duracao, easing: ENTRA_E_SAI, useNativeDriver: true }),
        Animated.timing(brilho, { toValue: v.brilho, duration: v.duracao, easing: ENTRA_E_SAI, useNativeDriver: true }),
        Animated.timing(escala, { toValue: v.tamanho / BASE, duration: v.duracao, easing: ENTRA_E_SAI, useNativeDriver: true }),
      ]);
      atual.start(({ finished }) => {
        if (finished) viajar();
      });
    };
    viajar();
    // começou ou parou de ouvir: larga a viagem lenta e sorteia uma no ritmo novo
    const sair = aoMudarOuvindo(() => {
      atual?.stop();
      pos.stopAnimation((v) => {
        onde.current = v;
        viajar();
      });
    });
    return () => {
      vivo = false;
      sair();
      atual?.stop();
    };
  }, [pos, brilho, escala]);

  const h = altura * BASE;
  const esq = lado === 'esq';
  // ouvindo, a mancha engorda pra dentro (sem sair da borda)
  // e a voz engorda mais (falou alto = mais grossa, como a Siri)
  const largura = Animated.add(
    forca.interpolate({ inputRange: [0, 1], outputRange: [1, 1.4] }),
    voz.interpolate({ inputRange: [0, 1], outputRange: [0, 0.9] }),
  );
  const compensa = Animated.multiply(Animated.add(largura, -1), (esq ? 1 : -1) * LARGURA * 0.5);
  return (
    <Animated.Image
      source={LUZ}
      resizeMode="stretch"
      style={{
        position: 'absolute',
        top: 0,
        [esq ? 'left' : 'right']: 0,
        width: LARGURA,
        height: h,
        opacity: brilho,
        transform: [
          { translateY: pos.interpolate({ inputRange: [0, 1], outputRange: [-h / 2, altura - h / 2] }) },
          { translateX: compensa },
          { scaleY: escala },
          { scaleX: esq ? largura : Animated.multiply(largura, -1) },
        ],
      }}
    />
  );
}

export function BordaQueBrilha() {
  const [altura, setAltura] = useState(0);
  const forca = useRef(new Animated.Value(estaOuvindo() ? 1 : 0)).current;

  // Volume da fala, 0–1: segue a voz rápido (90 ms) e cai um pouco mais devagar.
  const voz = useRef(new Animated.Value(0)).current;
  const ultimaVoz = useRef(0);
  useEffect(
    () =>
      aoMudarVolume((v) => {
        const subindo = v > ultimaVoz.current;
        ultimaVoz.current = v;
        Animated.timing(voz, { toValue: v, duration: subindo ? 90 : 220, useNativeDriver: true }).start();
      }),
    [voz],
  );
  useEffect(
    () =>
      aoMudarOuvindo((ouvindo) => {
        Animated.timing(forca, { toValue: ouvindo ? 1 : 0, duration: 400, easing: SAIDA, useNativeDriver: true }).start();
      }),
    [forca],
  );

  // o brilho de base, a altura toda, sempre aceso de leve; ouvindo, acende mais
  const acesoDaBorda = voz.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.75] });

  return (
    <Animated.View
      pointerEvents="none"
      // Só aparece enquanto o microfone ouve (dono, 14/10: "só visível quando
      // eu estiver falando"); parado, tudo some em 400 ms.
      // ouvindo e calado: aceso pela metade; falando, acende até o máximo
      style={[styles.camada, { opacity: Animated.multiply(forca, voz.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] })) }]}
      onLayout={(e) => setAltura(e.nativeEvent.layout.height)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {altura > 0 &&
        (['esq', 'dir'] as const).map((lado) => (
          <React.Fragment key={lado}>
            <Animated.Image
              source={BORDA}
              resizeMode="stretch"
              style={[
                styles.borda,
                lado === 'esq' ? { left: 0 } : { right: 0, transform: [{ scaleX: -1 }] },
                { opacity: acesoDaBorda },
              ]}
            />
            {Array.from({ length: LUZES_POR_LADO }, (_, i) => (
              <Luz key={i} altura={altura} lado={lado} forca={forca} voz={voz} />
            ))}
          </React.Fragment>
        ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  borda: { position: 'absolute', top: 0, bottom: 0, width: 40 },
  camada: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
});

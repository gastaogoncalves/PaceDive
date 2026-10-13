import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View, type ViewStyle } from 'react-native';
import { useCores } from '../theme';
import { comAlfa } from '../theme/tonal';
import { SAIDA, ENTRA_E_SAI } from '../lib/movimento';
import { proximaViagem } from '../lib/bordaQueBrilha';
import { aoMudarOuvindo, estaOuvindo } from '../data/ouvindo';

// A borda que brilha da Home (2.64.0, pedido do dono: "a borda que brilha,
// mas só dos lados" — opção B da prévia previas/home-exemplos.html, inspirada
// na Siri do iOS 18). Em cada lado, luzes laranja compridas sobem e descem
// sem parar; cada viagem é sorteada (lib/bordaQueBrilha.ts), então nunca se
// repete. Parado: calmo e fraco. Ouvindo (o microfone avisa por
// data/ouvindo.ts): corre, acende e engrossa. Tudo no motor nativo — o JS só
// sorteia a próxima viagem quando a anterior termina.

const LUZES_POR_LADO = 3;
/** Altura de desenho da luz, em fração da tela; o tamanho sorteado vira escala. */
const BASE = 0.5;

function Luz({ altura, lado, forca }: { altura: number; lado: 'esq' | 'dir'; forca: Animated.Value }) {
  const colors = useCores();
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
  const estilo: ViewStyle = {
    position: 'absolute',
    top: 0,
    [lado === 'esq' ? 'left' : 'right']: -2,
    width: 4,
    height: h,
    borderRadius: 2,
    backgroundColor: colors.primary,
    boxShadow: `0px 0px 16px 5px ${comAlfa(colors.primary, 0.55)}`,
  };
  return (
    <Animated.View
      style={[
        estilo,
        {
          opacity: brilho,
          transform: [
            { translateY: pos.interpolate({ inputRange: [0, 1], outputRange: [-h / 2, altura - h / 2] }) },
            { scaleY: escala },
            { scaleX: forca.interpolate({ inputRange: [0, 1], outputRange: [1, 1.8] }) },
          ],
        },
      ]}
    />
  );
}

export function BordaQueBrilha() {
  const colors = useCores();
  const [altura, setAltura] = useState(0);
  const forca = useRef(new Animated.Value(estaOuvindo() ? 1 : 0)).current;

  useEffect(
    () =>
      aoMudarOuvindo((ouvindo) => {
        Animated.timing(forca, { toValue: ouvindo ? 1 : 0, duration: 400, easing: SAIDA, useNativeDriver: true }).start();
      }),
    [forca],
  );

  // o fio de base, sempre aceso de leve; ouvindo, acende mais
  const fio = useMemo<ViewStyle>(
    () => ({
      position: 'absolute',
      top: 0,
      bottom: 0,
      width: 2,
      backgroundColor: colors.primary,
      boxShadow: `0px 0px 10px 2px ${comAlfa(colors.primary, 0.4)}`,
    }),
    [colors.primary],
  );
  const acesoDoFio = forca.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0.5] });

  return (
    <View
      pointerEvents="none"
      style={styles.camada}
      onLayout={(e) => setAltura(e.nativeEvent.layout.height)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {altura > 0 &&
        (['esq', 'dir'] as const).map((lado) => (
          <React.Fragment key={lado}>
            <Animated.View style={[fio, lado === 'esq' ? { left: -1 } : { right: -1 }, { opacity: acesoDoFio }]} />
            {Array.from({ length: LUZES_POR_LADO }, (_, i) => (
              <Luz key={i} altura={altura} lado={lado} forca={forca} />
            ))}
          </React.Fragment>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  camada: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
});

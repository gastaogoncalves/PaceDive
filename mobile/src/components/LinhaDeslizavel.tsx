import React, { useMemo, useRef, useState } from 'react';
import { Animated, LayoutAnimation, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { Txt } from './Txt';
import { radius, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { MOLA_SUAVE, SAIDA } from '../lib/movimento';

// Arrastar pra esquerda revela o "Excluir" (aprovado na prévia do dono,
// depois de 5 idas e vindas sobre a forma):
//  - a linha e o vermelho ficam ENCOSTADOS e os dois com a ponta redonda;
//  - o vermelho existe só no espaço que abre (+14 px por baixo da ponta
//    redonda da linha) — com ele inteiro por baixo, vazava um fio vermelho
//    nas bordas;
//  - pra direita quase não anda (15%); depois de −200 px, só 30%;
//  - soltou além de −150: exclui; entre −44 e −150: trava aberta em −88;
//    menos que isso: volta. Tocar numa linha aberta fecha.
// Tudo no motor nativo (translateX), como a gota.

const ABERTA = -88;
const DIRETO = -150;
const TRAVA = -44;

export function LinhaDeslizavel({
  children,
  aoExcluir,
  rotulo,
}: {
  children: React.ReactNode;
  aoExcluir: () => void;
  /** Pro leitor de tela: "Excluir <rotulo>". */
  rotulo: string;
}) {
  const colors = useCores();
  const s = useMemo(() => criarEstilos(colors), [colors]);
  const x = useRef(new Animated.Value(0)).current;
  const pos = useRef(0);
  const inicio = useRef(0);
  const [largura, setLargura] = useState(0);
  const [aberta, setAberta] = useState(false);
  // Durante o arrasto (e um instante depois), uma camada por cima engole o
  // toque: senão o "soltar" chega no botão da linha e abre a edição.
  const [arrastando, setArrastando] = useState(false);
  const soltouEm = useRef(0);

  const ir = (alvo: number, fim?: () => void) => {
    pos.current = alvo;
    setAberta(alvo < 0);
    Animated.timing(x, { toValue: alvo, duration: 400, easing: MOLA_SUAVE, useNativeDriver: true }).start(fim);
  };

  const excluir = () => {
    pos.current = -largura * 1.1;
    Animated.timing(x, { toValue: -largura * 1.1, duration: 300, easing: SAIDA, useNativeDriver: true }).start(() => {
      // A linha fecha o espaço e a lista sobe (360 ms).
      LayoutAnimation.configureNext(LayoutAnimation.create(360, 'easeInEaseOut', 'opacity'));
      aoExcluir();
    });
  };

  const gesto = useMemo(
    () =>
      PanResponder.create({
        // Só pega o dedo quando o movimento é claramente de lado: a lista
        // continua rolando pra cima e pra baixo.
        // Na fase de CAPTURA: a linha tem botões dentro (marcar, editar), e
        // sem isso o toque ficava com eles — arrastar virava "editar".
        onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          setArrastando(true);
          x.stopAnimation((v) => {
            inicio.current = v;
          });
        },
        onPanResponderMove: (_, g) => {
          const dx = inicio.current + g.dx;
          const v = dx > 0 ? dx * 0.15 : dx < -200 ? -200 + (dx + 200) * 0.3 : dx;
          pos.current = v;
          x.setValue(v);
        },
        onPanResponderRelease: () => {
          soltouEm.current = Date.now();
          setTimeout(() => setArrastando(false), 350);
          const v = pos.current;
          if (v < DIRETO) excluir();
          else if (v < TRAVA) ir(ABERTA);
          else ir(0);
        },
        onPanResponderTerminate: () => {
          setArrastando(false);
          ir(pos.current < TRAVA ? ABERTA : 0);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [largura],
  );

  // O vermelho: do tamanho da linha, mas deslocado pra que a borda esquerda
  // dele fique 14 px por baixo da ponta da linha — e só ali.
  // Em repouso (x = 0) ele fica todo fora da linha: nada de vermelho à vista.
  const vermelhoX = x.interpolate({
    inputRange: [-largura * 2, -1, 0],
    outputRange: [-largura - 14, largura - 15, largura],
    extrapolate: 'clamp',
  });

  return (
    <View style={s.linha} onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
      {largura > 0 && (
        <Animated.View
          style={[
            s.vermelho,
            { width: largura, transform: [{ translateX: vermelhoX }] },
          ]}
        >
          <Pressable
            onPress={excluir}
            style={s.botao}
            accessibilityRole="button"
            accessibilityLabel={`Excluir ${rotulo}`}
          >
            <Txt variant="subheading" color={colors.onGasto}>
              Excluir
            </Txt>
          </Pressable>
        </Animated.View>
      )}
      <Animated.View {...gesto.panHandlers} style={[s.frente, { transform: [{ translateX: x }] }]}>
        {children}
        {(aberta || arrastando) && (
          // Aberta: tocar em qualquer lugar da linha fecha, em vez de editar.
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              if (Date.now() - soltouEm.current < 350) return; // é o fim do arrasto
              ir(0);
            }}
            accessibilityLabel="Fechar"
          />
        )}
      </Animated.View>
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    linha: { overflow: 'hidden' },
    vermelho: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      backgroundColor: colors.gasto,
      borderTopRightRadius: radius.md,
      borderBottomRightRadius: radius.md,
      alignItems: 'flex-start',
      justifyContent: 'center',
    },
    botao: { width: -ABERTA, paddingLeft: 14, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
    frente: {
      backgroundColor: colors.surfaceContainer,
      borderTopRightRadius: radius.md,
      borderBottomRightRadius: radius.md,
    },
  });

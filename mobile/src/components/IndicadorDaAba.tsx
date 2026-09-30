import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { SAIDA } from '../lib/movimento';

// O tracinho laranja da barra de abas DESLIZA de uma aba pra outra (pedido do
// dono: "a linha de selecionar passar para outro elemento"), esticando no meio
// do caminho, em vez de sumir numa e aparecer na outra.
//
// Cada aba desenha um `LugarDoTracinho` invisível (o espaço do tracinho, acima
// do ícone) que diz onde fica na tela; a barra desenha UM tracinho por cima e
// o leva até o lugar da aba ativa. Tudo no motor nativo.

const LARGURA = 22;
const ALTURA = 3;

type Lugar = { cx: number; y: number };
const lugares = new Map<string, Lugar>();
const ouvintes = new Set<() => void>();

function registrar(nome: string, l: Lugar) {
  const antes = lugares.get(nome);
  if (antes && Math.abs(antes.cx - l.cx) < 0.5 && Math.abs(antes.y - l.y) < 0.5) return;
  lugares.set(nome, l);
  ouvintes.forEach((f) => f());
}

/** O espaço do tracinho dentro do ícone da aba (invisível; só mede). */
export function LugarDoTracinho({ nome }: { nome: string }) {
  const ref = useRef<View>(null);
  const medir = () =>
    ref.current?.measureInWindow((x, y, w) => {
      if (w > 0) registrar(nome, { cx: x + w / 2, y });
    });
  return <View ref={ref} onLayout={medir} style={styles.lugar} />;
}

/** A barra de abas com o tracinho que desliza até a aba `ativa`. */
export function BarraComTracinho({ ativa, cor, children }: { ativa: string; cor: string; children: React.ReactNode }) {
  const ref = useRef<View>(null);
  const [origem, setOrigem] = useState<{ x: number; y: number } | null>(null);
  const [, redesenhar] = useState(0);
  useEffect(() => {
    const f = () => redesenhar((n) => n + 1);
    ouvintes.add(f);
    return () => {
      ouvintes.delete(f);
    };
  }, []);

  const alvo = lugares.get(ativa);
  const x = useRef(new Animated.Value(0)).current;
  const estica = useRef(new Animated.Value(1)).current;
  const posto = useRef(false);

  useEffect(() => {
    if (!alvo || !origem) return;
    const destino = alvo.cx - origem.x - LARGURA / 2;
    // A primeira vez só aparece no lugar; depois, desliza.
    if (!posto.current) {
      posto.current = true;
      x.setValue(destino);
      return;
    }
    Animated.parallel([
      Animated.timing(x, { toValue: destino, duration: 380, easing: SAIDA, useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(estica, { toValue: 2.2, duration: 150, easing: SAIDA, useNativeDriver: true }),
        Animated.timing(estica, { toValue: 1, duration: 260, easing: SAIDA, useNativeDriver: true }),
      ]),
    ]).start();
  }, [alvo?.cx, origem, x, estica]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View
      ref={ref}
      onLayout={() => ref.current?.measureInWindow((ox, oy) => setOrigem({ x: ox, y: oy }))}
    >
      {children}
      {alvo && origem && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.tracinho,
            { backgroundColor: cor, top: alvo.y - origem.y, transform: [{ translateX: x }, { scaleX: estica }] },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  lugar: { width: LARGURA, height: ALTURA },
  tracinho: { position: 'absolute', left: 0, width: LARGURA, height: ALTURA, borderRadius: 2 },
});

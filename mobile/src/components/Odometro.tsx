import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Txt } from './Txt';
import { type } from '../theme';
import { ENTRA_E_SAI, MOLA_SUAVE, SAIDA, useReduzirMovimento } from '../lib/movimento';

// O saldo como odômetro: cada dígito é uma coluna de 0 a 9 que ROLA até o
// número novo (950 ms, mola suave), 60 ms de atraso por dígito da esquerda
// pra direita. Subiu: pisca verde; caiu: vermelho — por 1,3 s, e volta à cor
// de sempre. Aprovado na prévia do dono. A troca de cor é uma transição
// (duas camadas se cruzando), não um corte.
//
// Com os valores ocultos o texto não tem dígito ("R$ **,**") e nada rola.
// É animação grande: com "reduzir movimento" o número só troca.

const ALTURA = Math.round((type.numericLarge.fontSize ?? 26) * 1.25);
const DIGITOS = '0123456789'.split('');

export function Odometro({
  texto,
  valor,
  cor,
  corSubiu,
  corCaiu,
  rodada,
  corDePartida,
}: {
  /** O valor já formatado (money), com sinal se houver. */
  texto: string;
  /** O número por trás, pra saber se subiu ou caiu. */
  valor: number;
  cor: string;
  corSubiu: string;
  corCaiu: string;
  /**
   * Muda a cada vez que a tela aparece: os dígitos rolam DO ZERO até o valor
   * e a cor vem de `corDePartida` até a de agora (pedido do dono — abrir o
   * Financeiro com o número parado parecia "sem animação").
   */
  rodada?: number;
  corDePartida?: string;
}) {
  const reduzir = useReduzirMovimento();
  const anterior = useRef(valor);
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    if (valor === anterior.current) return;
    const subiu = valor > anterior.current;
    anterior.current = valor;
    setFlash(subiu ? corSubiu : corCaiu);
    const t = setTimeout(() => setFlash(null), 1300);
    return () => clearTimeout(t);
  }, [valor, corSubiu, corCaiu]);

  // A COR também anda, não troca de uma vez (pedido do dono): o número é
  // desenhado duas vezes, uma em cima da outra — a cor de antes vai sumindo
  // e a nova aparecendo (opacidade no motor nativo; cor de texto não anima
  // no nativo). Vermelho → verde junto com os dígitos rolando.
  const alvo = flash ?? cor;
  const [cores, setCores] = useState({ de: alvo, para: alvo });
  const mistura = useRef(new Animated.Value(1)).current;
  const visivel = useRef(alvo);
  useEffect(() => {
    if (alvo === visivel.current) return;
    const de = visivel.current;
    visivel.current = alvo;
    setCores({ de, para: alvo });
  }, [alvo]);
  // Toda vez que a tela aparece: a cor sai da de partida e chega na de agora
  // junto com os dígitos (950 ms, a mesma duração da rolagem).
  useLayoutEffect(() => {
    if (rodada === undefined || !corDePartida || reduzir) return;
    setCores({ de: corDePartida, para: visivel.current });
    mistura.setValue(0);
    // Entra-e-sai (não a mola): o vermelho fica à vista antes de virar verde.
    Animated.timing(mistura, { toValue: 1, duration: 1000, easing: ENTRA_E_SAI, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rodada]);

  useLayoutEffect(() => {
    if (cores.de === cores.para || cores.de === corDePartida) return;
    mistura.setValue(0);
    if (reduzir) {
      mistura.setValue(1);
      return;
    }
    // Indo pro flash: rápido (400 ms); voltando à cor de sempre: devagar.
    Animated.timing(mistura, {
      toValue: 1,
      duration: cores.para === cor ? 700 : 400,
      easing: SAIDA,
      useNativeDriver: true,
    }).start();
  }, [cores, mistura, reduzir, cor]);

  return (
    <View accessible accessibilityLabel={texto}>
      {/* A cor de antes some ANTES de a nova aparecer: vermelho e verde
          sobrepostos no meio dão marrom (tom já recusado pelo dono). */}
      <Animated.View style={{ opacity: mistura.interpolate({ inputRange: [0, 0.55, 1], outputRange: [1, 0, 0] }) }}>
        <Linha texto={texto} cor={cores.de} reduzir={reduzir} rodada={rodada} />
      </Animated.View>
      <Animated.View
        style={[StyleSheet.absoluteFill, { opacity: mistura.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, 0, 1] }) }]}
        importantForAccessibility="no-hide-descendants"
      >
        <Linha texto={texto} cor={cores.para} reduzir={reduzir} rodada={rodada} />
      </Animated.View>
    </View>
  );
}

function Linha({ texto, cor, reduzir, rodada }: { texto: string; cor: string; reduzir: boolean; rodada?: number }) {
  const caracteres = texto.split('');
  const totalDigitos = caracteres.filter((c) => /\d/.test(c)).length;
  let k = 0;

  return (
    <View style={styles.linha}>
      {caracteres.map((c, i) => {
        if (!/\d/.test(c)) {
          return (
            <Txt key={`c${i}-${c}`} variant="numericLarge" color={cor} style={styles.fixo}>
              {c}
            </Txt>
          );
        }
        const indice = k++;
        // A chave conta da DIREITA: o dígito das unidades continua sendo a
        // mesma coluna quando o número ganha uma casa, e só ele rola.
        return (
          <Coluna
            key={`d${totalDigitos - indice}`}
            digito={Number(c)}
            atraso={60 * indice}
            cor={cor}
            reduzir={reduzir}
            rodada={rodada}
          />
        );
      })}
    </View>
  );
}

function Coluna({
  digito,
  atraso,
  cor,
  reduzir,
  rodada,
}: {
  digito: number;
  atraso: number;
  cor: string;
  reduzir: boolean;
  rodada?: number;
}) {
  const y = useRef(new Animated.Value(rodada !== undefined && !reduzir ? 0 : digito)).current;
  // A tela apareceu de novo: volta pro zero e rola até o dígito.
  const ultimaRodada = useRef(rodada);
  useEffect(() => {
    if (rodada === undefined || reduzir || rodada === ultimaRodada.current) return;
    ultimaRodada.current = rodada;
    y.setValue(0);
    Animated.timing(y, { toValue: digito, duration: 950, delay: atraso, easing: MOLA_SUAVE, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rodada]);
  useEffect(() => {
    if (reduzir) {
      y.setValue(digito);
      return;
    }
    Animated.timing(y, { toValue: digito, duration: 950, delay: atraso, easing: MOLA_SUAVE, useNativeDriver: true }).start();
  }, [digito, atraso, reduzir, y]);

  return (
    <View style={styles.janela}>
      <Animated.View
        style={{ transform: [{ translateY: y.interpolate({ inputRange: [0, 9], outputRange: [0, -9 * ALTURA] }) }] }}
      >
        {DIGITOS.map((d) => (
          <Txt key={d} variant="numericLarge" color={cor} style={styles.digito}>
            {d}
          </Txt>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'flex-start', height: ALTURA, overflow: 'hidden' },
  janela: { height: ALTURA, overflow: 'hidden' },
  digito: { height: ALTURA, lineHeight: ALTURA, textAlign: 'center' },
  fixo: { height: ALTURA, lineHeight: ALTURA },
});

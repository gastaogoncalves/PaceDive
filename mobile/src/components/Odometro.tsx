import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Txt } from './Txt';
import { type } from '../theme';
import { MOLA_SUAVE } from '../lib/movimento';

// O saldo como odômetro: cada dígito é uma coluna de 0 a 9 que ROLA até o
// número novo (950 ms, mola suave), 60 ms de atraso por dígito da esquerda
// pra direita. Subiu: pisca verde; caiu: vermelho — por 1,3 s, e volta à cor
// de sempre. Aprovado na prévia do dono.
//
// Com os valores ocultos o texto não tem dígito ("R$ **,**") e nada rola.
// Roda SEMPRE, mesmo com "reduzir animações" do Android ligado: o dono quer
// ver o saldo rolando (no celular dele ela sumia por causa desse ajuste).

const ALTURA = Math.round((type.numericLarge.fontSize ?? 26) * 1.25);
const DIGITOS = '0123456789'.split('');

export function Odometro({
  texto,
  valor,
  cor,
  corSubiu,
  corCaiu,
}: {
  /** O valor já formatado (money), com sinal se houver. */
  texto: string;
  /** O número por trás, pra saber se subiu ou caiu. */
  valor: number;
  cor: string;
  corSubiu: string;
  corCaiu: string;
}) {
  const reduzir = false;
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

  const corAgora = flash ?? cor;
  const caracteres = texto.split('');
  const totalDigitos = caracteres.filter((c) => /\d/.test(c)).length;
  let k = 0;

  return (
    <View style={styles.linha} accessible accessibilityLabel={texto}>
      {caracteres.map((c, i) => {
        if (!/\d/.test(c)) {
          return (
            <Txt key={`c${i}-${c}`} variant="numericLarge" color={corAgora} style={styles.fixo}>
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
            cor={corAgora}
            reduzir={reduzir}
          />
        );
      })}
    </View>
  );
}

function Coluna({ digito, atraso, cor, reduzir }: { digito: number; atraso: number; cor: string; reduzir: boolean }) {
  // Nasce no 0 e rola até o dígito: ao abrir o Financeiro o saldo já chega
  // rolando.
  const y = useRef(new Animated.Value(reduzir ? digito : 0)).current;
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

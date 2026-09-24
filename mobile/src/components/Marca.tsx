import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

// O símbolo do PaceDive: a arte do Gastão, com o fundo removido.
//
// Aqui já esteve um desenho meu — um anel aberto com o pulso atravessando,
// feito quando o pedido foi "mais minimalista". Era outra marca, não uma
// versão desta, e foi trocada de volta.
//
// A arte é PNG e não vetor, e desta vez por um motivo simples: o desenho tem
// relevo e gradiente. Já tentei refazê-lo em SVG e o que saiu foi uma
// aproximação — arcos concêntricos no lugar de crescentes que afinam, sem
// volume. Marca aproximada não é marca.
//
// O fundo preto do arquivo original foi removido por limiar, e não por alfa
// tirado do canal mais forte: o laranja escuro do relevo tem canal fraco e
// teria virado semitransparente, achatando justamente o volume que faz o
// desenho ser o que é. Só a borda suavizada ficou com alfa parcial, na cor
// média do desenho — desmultiplicar a cor de pixel quase preto amplifica o
// ruído dos canais e deixava uma franja azulada em volta de tudo.

const ARTE = require('../../assets/marca.png');

export function Marca({ size = 64 }: { size?: number }) {
  return (
    <View accessibilityRole="image" accessibilityLabel="PaceDive">
      <Image
        source={ARTE}
        style={[styles.arte, { width: size, height: size }]}
        // A arte é quadrada e já tem folga própria: `contain` garante que
        // nenhum tamanho pedido corte as pontas das voltas.
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  arte: { alignSelf: 'center' },
});

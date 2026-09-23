import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

// O símbolo do PaceDive.
//
// É a arte de verdade, e não um desenho equivalente. Cheguei a refazer as três
// voltas em SVG pra poder tingir a marca pela cor do tema — e o resultado era
// uma aproximação: arcos concêntricos no lugar de crescentes que afinam, sem o
// volume. Marca aproximada não é marca.
//
// Perder o tingimento não custa nada aqui, porque logo NÃO acompanha tema: ela
// é identidade, e identidade fica igual no claro, no escuro e depois que você
// trocar a cor de destaque do app — como o logotipo de um banco, que não muda
// de cor conforme o aplicativo. A cor do APP é que é variável, e mora em
// `theme/marca.ts`.
//
// (Antes daqui: estrelinhas ✨, clichê de produto de IA, e depois um desenho de
// checklist que era provisório até existir uma marca de fato.)

const ARTE = require('../../assets/marca.png');

export function Marca({ size = 64 }: { size?: number }) {
  return (
    <View accessibilityRole="image" accessibilityLabel="PaceDive">
      <Image
        source={ARTE}
        style={[styles.arte, { width: size, height: size }]}
        // A arte é quadrada e já vem com a folga certa em volta; `contain`
        // garante que nenhum tamanho pedido corte as pontas das voltas.
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  arte: { alignSelf: 'center' },
});

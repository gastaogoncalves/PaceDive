import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Altura do teclado aberto, em pixels. 0 quando fechado.
 *
 * Existe por causa dos formulários em `Modal`. O `KeyboardAvoidingView` do
 * `Screen` resolve as telas normais, mas no Android um Modal abre uma JANELA
 * PRÓPRIA, e o `adjustResize` declarado no AndroidManifest não alcança essa
 * janela — o teclado sobe por cima do campo e você digita às cegas.
 *
 * Medir a altura e reservar o espaço embaixo da folha funciona nos dois
 * sistemas e não depende de configuração nativa nenhuma.
 *
 * No iOS usamos os eventos `Will`, que disparam junto com a animação; no
 * Android só existem os `Did`.
 */
export function useAlturaTeclado(): number {
  const [altura, setAltura] = useState(0);

  useEffect(() => {
    const aoAbrir = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const aoFechar = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const abriu = Keyboard.addListener(aoAbrir, (e) => setAltura(e.endCoordinates.height));
    const fechou = Keyboard.addListener(aoFechar, () => setAltura(0));

    return () => {
      abriu.remove();
      fechou.remove();
    };
  }, []);

  return altura;
}

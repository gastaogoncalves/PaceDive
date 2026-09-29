import { useEffect, useState } from 'react';
import { AccessibilityInfo, Easing } from 'react-native';

// As curvas das animações novas (aprovadas pelo dono numa prévia HTML).
// Os mesmos números do protótipo em CSS, pra o app ficar igual à prévia.

/** Passa do ponto e volta (estrelas, selo, anel pronto). */
export const MOLA = Easing.bezier(0.34, 1.56, 0.64, 1);
/** Passa só um pouco do ponto (filtros, avisos, barras, saldo). */
export const MOLA_SUAVE = Easing.bezier(0.3, 1.3, 0.6, 1);
/** Rápida no começo, freia no fim (gaveta, entrada de lista). */
export const SAIDA = Easing.bezier(0.22, 1, 0.36, 1);
/** Devagar nas pontas (revelação do tema, anel do resumo). */
export const ENTRA_E_SAI = Easing.bezier(0.65, 0, 0.35, 1);

/**
 * O "reduzir movimento" do sistema.
 *
 * Só as animações GRANDES (saldo rolando, gráfico crescendo) respeitam — as
 * pequenas rodam sempre, como a gota do +1: no celular do dono essa opção
 * estava ligada e apagava a animação, e ele quer ver.
 */
export function useReduzirMovimento(): boolean {
  const [reduzir, setReduzir] = useState(false);
  useEffect(() => {
    let vivo = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => vivo && setReduzir(v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduzir);
    return () => {
      vivo = false;
      sub.remove();
    };
  }, []);
  return reduzir;
}

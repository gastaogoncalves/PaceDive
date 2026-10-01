import { Easing, LayoutAnimation } from 'react-native';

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
 * O "reduzir movimento" do sistema — IGNORADO de propósito (2.45.2).
 *
 * O celular do dono tem "Remover animações" ligado e ele QUER as animações
 * (saldo rolando, gráfico subindo): respeitar o ajuste apagava as duas e
 * parecia que tinham sido tiradas. Devolve sempre false; o gancho fica pra
 * não mexer em quem chama.
 */
export function useReduzirMovimento(): boolean {
  return false;
}

// O "elemento cinza" do Android: um cartão com sombra (elevation) que fica
// TRANSLÚCIDO durante uma animação deixa ver a própria sombra por baixo — um
// bloco cinza do tamanho dele. Foi o "tilt" da troca de aba (2.45.3) e
// voltava em toda animação de transparência sobre cartões. Duas regras:

/**
 * Mudança de layout animada (lista abrindo, mês trocando, linha saindo) SEM
 * transparência: quem entra ou sai cresce/encolhe na altura, quem fica
 * desliza. O preset do React Native usa opacidade — não usar.
 */
export function animarLayout(duracao = 300): void {
  LayoutAnimation.configureNext({
    duration: duracao,
    update: { type: 'easeInEaseOut' },
    create: { type: 'easeInEaseOut', property: 'scaleY' },
    delete: { type: 'easeInEaseOut', property: 'scaleY' },
  });
}

/**
 * Em todo `Animated.View` que anima `opacity` com cartões dentro: o bloco é
 * desenhado inteiro numa camada e só então fica translúcido, então a sombra
 * de dentro não vaza.
 */
export const SEM_SOMBRA_CINZA = { needsOffscreenAlphaCompositing: true, renderToHardwareTextureAndroid: true } as const;

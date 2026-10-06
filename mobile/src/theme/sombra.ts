import type { ViewStyle } from 'react-native';

// A sombra dos cartões (tema claro). Antes era `elevation` do Android, que
// nas bordas arredondadas desenha um contorno cinza por cima do canto (dono,
// 07/10: "uma faixa cinza no canto, parecendo uma borda por cima") e mostra a
// sombra por dentro quando o cartão fica translúcido (o "elemento cinza").
// `boxShadow` (arquitetura nova do React Native) desenha a sombra macia de
// verdade, igual à do site, só por fora do cartão.
export const SOMBRA_CARTAO: ViewStyle = { boxShadow: '0px 2px 10px rgba(11, 16, 32, 0.07)' };
export const SOMBRA_BAIXA: ViewStyle = { boxShadow: '0px 1px 3px rgba(11, 16, 32, 0.12)' };

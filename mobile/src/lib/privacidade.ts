// "Ocultar valores", como nos apps de banco: com o olho fechado, todo valor em
// dinheiro vira bolinhas — saldo, gastos, investimentos e os números dos
// gráficos. As barras e fatias continuam na tela (dá pra ver o formato do
// mês), mas nenhum valor aparece, nem tocando.
//
// É uma chave de módulo, lida pelas funções de formatar (`money`, `curto`),
// e não uma prop passada tela por tela: assim nenhum valor escapa por uma
// tela que esquecesse de checar. Quem manda nela é o TemaProvider, que também
// faz o app inteiro redesenhar quando ela muda.

let oculto = false;

export const MASCARA = '••••';

export function definirValoresOcultos(v: boolean): void {
  oculto = v;
}

export function valoresOcultos(): boolean {
  return oculto;
}

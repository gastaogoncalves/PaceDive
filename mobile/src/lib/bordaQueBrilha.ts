// As luzes da borda que brilha (Home, 2.64.0 — pedido do dono: "a borda que
// brilha, mas só dos lados", da prévia previas/home-exemplos.html, opção B,
// inspirada na Siri do iOS 18). Cada lado tem algumas luzes compridas que
// sobem e descem sem parar; cada viagem é sorteada aqui (para onde, em quanto
// tempo, quão acesa), então o desenho nunca se repete. Função pura: recebe o
// sorteio pra poder ser testada.

export interface Viagem {
  /** Para onde vai o centro da luz, de 0 (topo) a 1 (pé da tela). */
  ate: number;
  /** Quanto tempo leva, em ms. */
  duracao: number;
  /** Quão acesa chega, de 0 a 1. */
  brilho: number;
  /** Comprimento da luz, em fração da altura da tela. */
  tamanho: number;
}

/** Calmo (parado) ou agitado (ouvindo): o ouvindo é mais rápido e mais aceso. */
export function proximaViagem(de: number, ouvindo: boolean, sorteio: () => number = Math.random): Viagem {
  // anda pelo menos 0,25 da tela, pra não parecer que travou
  let ate = sorteio();
  if (Math.abs(ate - de) < 0.25) ate = de > 0.5 ? (de - 0.25) * ate : de + 0.25 + (0.75 - de) * ate;
  const duracao = ouvindo ? 900 + sorteio() * 900 : 3800 + sorteio() * 4200;
  const brilho = ouvindo ? 0.75 + sorteio() * 0.25 : 0.3 + sorteio() * 0.35;
  const tamanho = ouvindo ? 0.32 + sorteio() * 0.2 : 0.2 + sorteio() * 0.18;
  return { ate: Math.min(1, Math.max(0, ate)), duracao: Math.round(duracao), brilho, tamanho };
}

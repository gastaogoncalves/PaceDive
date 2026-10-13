// Se o microfone está ouvindo agora. O BotaoMicrofone avisa; quem quiser
// reagir (a borda que brilha da Home) escuta. Sem estado global de tela:
// só um valor e quem está inscrito.

type Ouvinte = (ouvindo: boolean) => void;

let atual = false;
const ouvintes = new Set<Ouvinte>();

export function marcarOuvindo(ouvindo: boolean): void {
  if (ouvindo === atual) return;
  atual = ouvindo;
  ouvintes.forEach((o) => o(ouvindo));
}

export function estaOuvindo(): boolean {
  return atual;
}

export function aoMudarOuvindo(o: Ouvinte): () => void {
  ouvintes.add(o);
  return () => {
    ouvintes.delete(o);
  };
}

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

// O volume da fala (2.66.2, dono: "queria que se eu falasse ela ficasse mais
// brilhante, que nem a Siri"), de 0 (silêncio) a 1 (alto). O BotaoMicrofone
// recebe do reconhecimento de voz umas 12 vezes por segundo.
type OuvinteDoVolume = (volume: number) => void;
const ouvintesDoVolume = new Set<OuvinteDoVolume>();

/** O Android manda de -2 a 10 (abaixo de 0 = inaudível); fala normal ~4–8. */
export function volumeDaFala(bruto: number): number {
  return Math.min(1, Math.max(0, (bruto - 1) / 7));
}

export function marcarVolume(volume: number): void {
  ouvintesDoVolume.forEach((o) => o(volume));
}

export function aoMudarVolume(o: OuvinteDoVolume): () => void {
  ouvintesDoVolume.add(o);
  return () => {
    ouvintesDoVolume.delete(o);
  };
}

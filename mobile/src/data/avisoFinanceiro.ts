// "Entrou um lançamento no Financeiro": quem salva um gasto ou uma entrada
// avisa aqui, e a barra de abas solta a gota com o "+1" em cima do Financeiro
// (components/GotaNaBarra.tsx). Serve pra quem lança de fora da aba — pelo
// microfone da Home — ver que o valor foi parar lá.

const ouvintes = new Set<() => void>();

export function avisarLancamento(): void {
  ouvintes.forEach((f) => f());
}

export function ouvirLancamento(f: () => void): () => void {
  ouvintes.add(f);
  return () => {
    ouvintes.delete(f);
  };
}

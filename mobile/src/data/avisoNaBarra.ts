// "Entrou (ou saiu) alguma coisa numa aba": quem cria uma tarefa, um gasto,
// uma nota… avisa aqui, e a barra de abas solta a gota com o "+1" em cima da
// aba certa (components/GotaNaBarra.tsx). Tirar algo pelo microfone da Home
// avisa com −1, em vermelho.
//
// Quem avisa na maioria dos casos é o próprio `data/api.ts`, ao salvar — assim
// vale pra qualquer tela que crie, sem cada uma lembrar de chamar.

export type AbaDaBarra = 'Tarefas' | 'Rotina' | 'Home' | 'Financeiro' | 'Treino';

export interface AvisoNaBarra {
  aba: AbaDaBarra;
  /** +1 (entrou, verde) ou −1 (saiu, vermelho). */
  sinal: 1 | -1;
}

const ouvintes = new Set<(a: AvisoNaBarra) => void>();

export function avisarNaBarra(aba: AbaDaBarra, sinal: 1 | -1 = 1): void {
  ouvintes.forEach((f) => f({ aba, sinal }));
}

export function ouvirAvisos(f: (a: AvisoNaBarra) => void): () => void {
  ouvintes.add(f);
  return () => {
    ouvintes.delete(f);
  };
}

// Achar o que tirar a partir do que foi falado: "tirar o gasto de 50 do
// mercado" tem que achar O gasto — e não apagar o errado. Função pura.
//
// Regras:
//  - toda palavra dita tem que aparecer no nome do item (sem acento, sem
//    maiúscula): "comprar pão" não pega "comprar leite";
//  - se disse valor, o valor tem que bater (ao centavo);
//  - entre os que batem, o mais recente vence (é quase sempre o que se quer
//    desfazer). Nada bate = null, e a tela diz que não achou.

const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

// Ligações não ajudam a achar nada e atrapalham ("de", "do", "no").
const VAZIAS = new Set(['de', 'do', 'da', 'dos', 'das', 'no', 'na', 'nos', 'nas', 'em', 'o', 'a', 'e', 'com', 'pra', 'pro', 'para']);

export interface Candidato {
  nome: string;
  /** Quanto mais recente, maior (data ISO ou id). */
  recencia: string | number;
  valor?: number;
}

export function acharParaRemover<T extends Candidato>(itens: T[], busca: string, valor: number | null): T | null {
  const palavras = normalizar(busca)
    .split(' ')
    .filter((p) => p.length > 1 && !VAZIAS.has(p));
  if (palavras.length === 0 && valor === null) return null;

  const batem = itens.filter((item) => {
    if (valor !== null && (item.valor === undefined || Math.abs(item.valor - valor) > 0.005)) return false;
    const nome = normalizar(item.nome);
    return palavras.every((p) => nome.includes(p));
  });
  if (batem.length === 0) return null;
  return batem.reduce((a, b) => (b.recencia > a.recencia ? b : a));
}

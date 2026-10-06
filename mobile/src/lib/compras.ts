// As compras lidas pelo QR da nota (pedido do dono, 06/10: "escaneei e não
// tenho como conferir os produtos"). Contas puras: buscar um produto numa
// compra ou em todas, e a linha de quantidade de cada item.

export interface ItemDaCompra {
  id: number;
  descricao: string;
  categoria: string | null;
  marca: string | null;
  quantidade: string;
  unidade: string | null;
  valorUnitario: string;
  valorTotal: string;
}

const simples = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

const palavras = (s: string) => simples(s).split(/[^a-z0-9]+/).filter(Boolean);

/**
 * O texto bate com a busca? Cada palavra buscada tem que aparecer. A nota
 * abrevia ("LEITE INTEG"), então "integral" também acha "INTEG": vale a
 * palavra da nota ser o começo da buscada (a partir de 3 letras).
 */
export function combina(texto: string, busca: string): boolean {
  const buscadas = palavras(busca);
  if (!buscadas.length) return true;
  const doTexto = palavras(texto);
  return buscadas.every((b) => doTexto.some((t) => t.includes(b) || (t.length >= 3 && b.startsWith(t))));
}

/** O item bate com a busca? Olha o nome, o tipo ("refrigerante") e a marca. */
export const itemCombina = (i: Pick<ItemDaCompra, 'descricao' | 'categoria' | 'marca'>, busca: string) =>
  combina([i.descricao, i.categoria ?? '', i.marca ?? ''].join(' '), busca);

/**
 * "2 × " / "0,532 kg × " — o que vai antes do preço unitário. Uma unidade
 * só não ganha "1 ×" (regra do app).
 */
export function quantidadeDoItem(i: Pick<ItemDaCompra, 'quantidade' | 'unidade'>): string {
  const q = Number(i.quantidade);
  if (!Number.isFinite(q) || q <= 0) return '';
  const un = (i.unidade ?? '').trim().toLowerCase();
  const porPeso = ['kg', 'g', 'l', 'ml'].includes(un);
  if (!porPeso && q === 1) return '';
  const numero = q.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
  return porPeso ? `${numero} ${un}` : numero;
}

/**
 * O tipo do produto ("Refrigerante" pra "COCA 2L", "Arroz" pra "ARROZ PARB
 * TIO JOAO"): legível, e toda linha fica com duas linhas (simetria).
 */
export function tipoDoItem(i: Pick<ItemDaCompra, 'categoria'>): string | null {
  const c = (i.categoria ?? '').trim();
  return c ? c.charAt(0).toUpperCase() + c.slice(1) : null;
}

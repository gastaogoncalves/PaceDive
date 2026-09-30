// "Sem categoria": o que ficou sem categoria nos gastos e nos produtos das
// notas, e o que as regras de HOJE já sabem classificar (pedido do dono,
// 01/10/2026: "reportar numa tabela pra mapear, e classificar o que dá").
//
// Puro: a rota lê o banco e grava; aqui só se decide.

import { classificar, type Categoria } from './classificador';
import { entenderProduto } from './produto';

export interface GastoSemCategoria {
  id: number;
  desc: string;
  valor: number;
  date: string;
  /** O que o classificador diz hoje; `null` = continua sem saber. */
  sugestao: Categoria | null;
}

export interface ProdutoSemCategoria {
  descricao: string;
  /** Quantas vezes apareceu nas notas. */
  vezes: number;
  /** O que o leitor de produtos diz hoje; `null` = continua sem saber. */
  sugestao: string | null;
  /** Unidade da nota (KG, UN), que o leitor usa pra itens vendidos por peso. */
  unidade: string | null;
}

export function revisarGastos(
  lista: { id: number; desc: string; amount: string | number; date: string; category: string | null }[],
): GastoSemCategoria[] {
  return lista
    .filter((g) => !g.category)
    .map((g) => ({ id: g.id, desc: g.desc, valor: Number(g.amount), date: g.date, sugestao: classificar(g.desc).categoria }))
    .sort((a, b) => Number(a.sugestao !== null) - Number(b.sugestao !== null) || b.date.localeCompare(a.date));
}

/**
 * Produtos que o leitor não RECONHECIA quando a nota entrou (categoria vazia
 * ou só a primeira palavra do nome) ou que não reconhece hoje — um por
 * descrição (o mesmo item em várias notas conta uma vez, com "vezes").
 */
export function revisarProdutos(
  lista: { descricao: string; unidade: string | null; categoria: string | null }[],
): ProdutoSemCategoria[] {
  const porNome = new Map<string, ProdutoSemCategoria>();
  for (const item of lista) {
    const p = entenderProduto(item.descricao, item.unidade);
    const agora = p.reconhecido ? p.categoria : null;
    // Já estava gravado com a categoria que o leitor dá hoje: nada a fazer.
    if (agora && item.categoria === agora) continue;
    const chave = item.descricao.trim().toUpperCase();
    const atual = porNome.get(chave);
    if (atual) atual.vezes++;
    else porNome.set(chave, { descricao: item.descricao.trim(), vezes: 1, sugestao: agora, unidade: item.unidade });
  }
  // Os que continuam sem saber primeiro — são os que precisam de mapa.
  return [...porNome.values()].sort(
    (a, b) => Number(a.sugestao !== null) - Number(b.sugestao !== null) || b.vezes - a.vezes,
  );
}

/** A tabela pra mandar pro mapeamento: só o que continua sem categoria. */
export function tabelaParaMapear(gastos: GastoSemCategoria[], produtos: ProdutoSemCategoria[]): string {
  const g = gastos.filter((x) => !x.sugestao);
  const p = produtos.filter((x) => !x.sugestao);
  const linhas: string[] = [];
  if (g.length) {
    linhas.push('GASTOS SEM CATEGORIA', '| Descrição | Valor | Data |', '|---|---:|---|');
    for (const x of g) linhas.push(`| ${x.desc} | ${x.valor.toFixed(2).replace('.', ',')} | ${x.date.split('-').reverse().join('/')} |`);
  }
  if (p.length) {
    if (linhas.length) linhas.push('');
    linhas.push('PRODUTOS SEM CATEGORIA', '| Produto | Vezes |', '|---|---:|');
    for (const x of p) linhas.push(`| ${x.descricao} | ${x.vezes} |`);
  }
  return linhas.join('\n') || 'Nada sem categoria.';
}

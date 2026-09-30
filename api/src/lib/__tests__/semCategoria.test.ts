// "Sem categoria": o relatório e a sugestão das regras de hoje.

import { revisarGastos, revisarProdutos, tabelaParaMapear } from '../semCategoria';

let falhas = 0;
const igual = (obtido: unknown, esperado: unknown, d: string) => {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${d}${ok ? '' : `  esperado=${JSON.stringify(esperado)} obtido=${JSON.stringify(obtido)}`}`);
};

const g = revisarGastos([
  { id: 1, desc: 'Gasolina', amount: '50.00', date: '2026-09-20', category: null },
  { id: 2, desc: 'Presente da Giovanna', amount: '80', date: '2026-09-25', category: null },
  { id: 3, desc: 'Mercado', amount: '100', date: '2026-09-26', category: 'mercado' },
]);
igual(g.map((x) => [x.id, x.sugestao]), [[2, null], [1, 'transporte']], 'só os sem categoria; os sem sugestão primeiro');

const p = revisarProdutos([
  { descricao: 'CARNE BOV ALCATRA', unidade: 'KG', categoria: null },
  { descricao: 'CARNE BOV ALCATRA', unidade: 'KG', categoria: null },
  { descricao: 'XPTO 123', unidade: 'UN', categoria: null },
  { descricao: 'LEITE ITALAC INT 1L', unidade: 'UN', categoria: 'leite' },
]);
igual(p.map((x) => [x.descricao, x.vezes, x.sugestao]), [['XPTO 123', 1, null], ['CARNE BOV ALCATRA', 2, 'carne bovina']], 'produtos: um por nome, com as vezes');

const t = tabelaParaMapear(g, p);
igual(t.includes('Presente da Giovanna') && t.includes('XPTO 123') && !t.includes('Gasolina'), true, 'a tabela só leva o que continua sem categoria');

if (falhas) process.exit(1);

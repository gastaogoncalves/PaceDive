import { combina, itemCombina, quantidadeDoItem, tipoDoItem } from '../compras';

let falhas = 0;
function igual<T>(obtido: T, esperado: T, descricao: string) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${descricao}${ok ? '' : ` — veio ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`}`);
}

const leite = { descricao: 'LEITE UHT INTEG ITALAC 1L', categoria: 'leite', marca: 'italac' };
const coca = { descricao: 'COCA ORIGINAL 2,5L', categoria: 'refrigerante', marca: 'coca-cola' };

igual(itemCombina(leite, 'leite'), true, 'acha pelo nome');
igual(itemCombina(leite, 'Leite integral'), true, '"integral" acha a abreviação "INTEG"');
igual(itemCombina(leite, 'leite desnatado'), false, 'palavra que não está não acha');
igual(itemCombina(coca, 'refrigerante'), true, 'acha pelo tipo do produto');
igual(itemCombina(coca, 'coca'), true, 'acha pela marca/nome');
igual(itemCombina(coca, 'açúcar'), false, 'outro produto não acha');
igual(combina('Açougue São João', 'acougue sao'), true, 'sem acento e sem maiúscula');
igual(combina('qualquer', '   '), true, 'busca vazia mostra tudo');

igual(quantidadeDoItem({ quantidade: '1.000', unidade: 'UN' }), '', 'uma unidade não ganha "1 ×"');
igual(quantidadeDoItem({ quantidade: '3', unidade: 'UN' }), '3', 'três unidades');
igual(quantidadeDoItem({ quantidade: '0.532', unidade: 'KG' }), '0,532 kg', 'por peso');

igual(tipoDoItem(coca), 'Refrigerante', 'tipo que diz mais que o nome aparece');
igual(tipoDoItem(leite), 'Leite', 'tipo sempre aparece (linhas da mesma altura)');
igual(tipoDoItem({ categoria: null }), null, 'sem tipo');

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

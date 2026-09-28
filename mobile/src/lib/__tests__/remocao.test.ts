import { acharParaRemover } from '../remocao';
import { interpretar } from '../comandoVoz';

// "Tirar" pelo microfone: achar o item certo e nunca o errado.
const falhas: string[] = [];
const conferir = (ok: boolean, msg: string) => {
  if (!ok) falhas.push(msg);
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${msg}`);
};

const gastos = [
  { id: 1, nome: 'Mercado', recencia: '2026-09-02', valor: 50 },
  { id: 2, nome: 'Mercado', recencia: '2026-09-20', valor: 86.4 },
  { id: 3, nome: 'Cerveja para a sogra', recencia: '2026-09-25', valor: 4.19 },
  { id: 4, nome: 'Uber', recencia: '2026-09-26', valor: 21.9 },
];

conferir(acharParaRemover(gastos, 'mercado', 50)?.id === 1, 'nome + valor acha o gasto certo (não o mais recente de outro valor)');
conferir(acharParaRemover(gastos, 'mercado', null)?.id === 2, 'só o nome: o mais recente');
conferir(acharParaRemover(gastos, 'cerveja', 4.19)?.id === 3, 'acha com centavos');
conferir(acharParaRemover(gastos, '', 21.9)?.id === 4, 'só o valor também serve');
conferir(acharParaRemover(gastos, 'mercado', 99) === null, 'valor que não bate: não apaga nada');
conferir(acharParaRemover(gastos, 'farmacia', null) === null, 'nome que não existe: não apaga nada');
conferir(acharParaRemover(gastos, '', null) === null, 'sem nada pra procurar: não apaga nada');

const tarefas = [
  { id: 10, nome: 'Comprar pão', recencia: 10 },
  { id: 11, nome: 'Comprar leite', recencia: 11 },
];
conferir(acharParaRemover(tarefas, 'Comprar pão', null)?.id === 10, '"comprar pão" não pega "comprar leite"');
conferir(acharParaRemover(tarefas, 'comprar pao', null)?.id === 10, 'sem acento também acha');

// A frase inteira, do microfone à escolha.
const r = interpretar('tirar o gasto de 50 do mercado');
conferir(!!r && r.tipo === 'remover' && r.alvo === 'gasto' && r.valor === 50, 'a frase vira "tirar gasto de 50"');
if (r && r.tipo === 'remover') conferir(acharParaRemover(gastos, r.busca, r.valor)?.id === 1, 'e acha o gasto de 50 do mercado');
conferir(interpretar('tirar o lixo amanhã')?.tipo !== 'remover', '"tirar o lixo amanhã" continua sendo tarefa, não remoção');

console.log(`\n${falhas.length ? `${falhas.length} falha(s)` : 'tudo certo'}`);
process.exit(falhas.length ? 1 : 0);

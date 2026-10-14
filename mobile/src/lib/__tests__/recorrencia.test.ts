// Quando um compromisso que se repete acontece.
//
// Testado porque recorrência erra em datas que só aparecem meses depois — dia
// 31 num mês de 30, último dia útil caindo em fim de semana, evento antigo
// dentro de uma janela de hoje. Nada disso se vê olhando a tela hoje.

import { ocorrencias, expandir } from '../recorrencia';
import type { AppEvent, EventRepeat } from '../../data/types';

let falhas = 0;
function ok(condicao: boolean, descricao: string, detalhe = '') {
  if (!condicao) falhas++;
  console.log(`${condicao ? 'OK  ' : 'ERRO'} ${descricao}${detalhe ? `  ${detalhe}` : ''}`);
}

const evento = (date: string, repeat: EventRepeat): AppEvent => ({
  id: 1,
  title: 'x',
  type: 'reuniao',
  date,
  time: null,
  repeat,
});

function eq(e: AppEvent, de: string, ate: string, esperado: string[]) {
  const obtido = ocorrencias(e, de, ate);
  const igual = obtido.length === esperado.length && obtido.every((d, i) => d === esperado[i]);
  ok(igual, `${e.repeat} de ${e.date} em [${de}..${ate}]`, `-> ${obtido.join(', ') || 'nada'}`);
}

console.log('--- sem repetição: só o dia dele ---');
eq(evento('2026-09-10', 'nenhum'), '2026-09-01', '2026-09-30', ['2026-09-10']);
eq(evento('2026-08-10', 'nenhum'), '2026-09-01', '2026-09-30', []);

console.log('\n--- semanal e quinzenal ---');
eq(evento('2026-09-01', 'semanal'), '2026-09-01', '2026-09-22', [
  '2026-09-01', '2026-09-08', '2026-09-15', '2026-09-22',
]);
eq(evento('2026-09-01', 'quinzenal'), '2026-09-01', '2026-09-30', ['2026-09-01', '2026-09-15', '2026-09-29']);

console.log('\n--- evento antigo, janela de hoje: não repete o passado ---');
eq(evento('2026-01-05', 'semanal'), '2026-09-07', '2026-09-21', [
  '2026-09-07', '2026-09-14', '2026-09-21',
]);

console.log('\n--- todo dia 10 ---');
eq(evento('2026-09-10', 'mensal'), '2026-09-01', '2026-12-31', [
  '2026-09-10', '2026-10-10', '2026-11-10', '2026-12-10',
]);

console.log('\n--- dia 31 em mês que não tem 31 ---');
eq(evento('2026-01-31', 'mensal'), '2026-01-01', '2026-04-30', [
  '2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30',
]);

console.log('\n--- último dia do mês ---');
eq(evento('2026-09-30', 'mensal_ultimo'), '2026-09-01', '2026-12-31', [
  '2026-09-30', '2026-10-31', '2026-11-30', '2026-12-31',
]);

console.log('\n--- último dia ÚTIL: fim de semana volta pra sexta ---');
{
  // 31/05/2026 cai num domingo, então o último útil é sexta, 29/05.
  eq(evento('2026-05-29', 'mensal_ultimo_util'), '2026-05-01', '2026-05-31', ['2026-05-29']);
  // 31/08/2026 cai numa segunda — aqui o último dia É o último útil, e o
  // teste precisou ser corrigido, não o código: eu tinha suposto fim de semana.
  eq(evento('2026-08-03', 'mensal_ultimo_util'), '2026-08-01', '2026-08-31', ['2026-08-31']);

  const dia = ocorrencias(evento('2026-01-30', 'mensal_ultimo_util'), '2026-01-01', '2026-12-31');
  const todosUteis = dia.every((d) => {
    const s = new Date(d + 'T00:00:00').getDay();
    return s !== 0 && s !== 6;
  });
  ok(todosUteis, 'nenhuma ocorrência cai em sábado ou domingo', dia.join(', '));
  ok(dia.length === 12, 'uma por mês no ano', `${dia.length}`);
}

console.log('\n--- anual, inclusive 29 de fevereiro ---');
eq(evento('2026-03-15', 'anual'), '2026-01-01', '2028-12-31', [
  '2026-03-15', '2027-03-15', '2028-03-15',
]);
eq(evento('2024-02-29', 'anual'), '2026-01-01', '2026-12-31', ['2026-02-28']);

console.log('\n--- expandir devolve uma cópia por ocorrência, em ordem ---');
{
  const lista = expandir(
    [evento('2026-09-01', 'semanal'), { ...evento('2026-09-03', 'nenhum'), id: 2 }],
    '2026-09-01',
    '2026-09-10',
  );
  ok(lista.length === 3, 'duas semanais + uma avulsa', `${lista.length}`);
  ok(
    lista.map((e) => e.date).join(' ') === '2026-09-01 2026-09-03 2026-09-08',
    'em ordem de data',
    lista.map((e) => e.date).join(' '),
  );
  ok(lista.filter((e) => e.id === 1).length === 2, 'a série mantém o mesmo id');
}

{
  // "Todo dia" (2.66.0): uma por dia, só a partir do início
  const d = ocorrencias(evento('2026-10-14', 'diaria'), '2026-10-12', '2026-10-18');
  ok(d.join(' ') === '2026-10-14 2026-10-15 2026-10-16 2026-10-17 2026-10-18', 'todo dia a partir do começo', d.join(' '));
  const antigo = ocorrencias(evento('2024-01-01', 'diaria'), '2026-10-14', '2026-10-14');
  ok(antigo.join() === '2026-10-14', 'série antiga entra na janela sem laço longo', antigo.join());
}

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

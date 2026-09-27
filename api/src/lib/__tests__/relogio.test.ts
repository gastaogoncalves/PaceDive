// A lista do que o relógio pode fazer: fechada por padrão.

import { novoCodigo, relogioPode } from '../relogio';

let falhas = 0;
function igual<T>(obtido: T, esperado: T, descricao: string) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${descricao}${ok ? '' : `  esperado=${JSON.stringify(esperado)} obtido=${JSON.stringify(obtido)}`}`);
}

console.log('--- pode ---');
igual(relogioPode('GET', '/api/workout'), true, 'ver o treino');
igual(relogioPode('POST', '/api/workout/logs'), true, 'registrar o treino');
igual(relogioPode('PATCH', '/api/tasks/42'), true, 'marcar tarefa');
igual(relogioPode('get', '/api/notes/'), true, 'método minúsculo e barra no fim');
igual(relogioPode('DELETE', '/api/relogio/sessao'), true, 'se desconectar');

console.log('\n--- não pode ---');
igual(relogioPode('POST', '/api/expenses'), false, 'criar gasto');
igual(relogioPode('GET', '/api/expenses'), false, 'lista de gastos (só o resumo)');
igual(relogioPode('POST', '/api/auth/senha'), false, 'trocar senha');
igual(relogioPode('POST', '/api/relogio/codigo'), false, 'gerar código pra outro relógio');
igual(relogioPode('DELETE', '/api/tasks/42'), false, 'apagar tarefa');
igual(relogioPode('PATCH', '/api/tasks/abc'), false, 'id que não é número');
igual(relogioPode('GET', '/api/workout/logs/../settings'), false, 'caminho torto');
igual(relogioPode('GET', '/api/rota-que-ainda-nao-existe'), false, 'rota nova nasce proibida');

console.log('\n--- código ---');
igual(novoCodigo(() => 0.000123), '000123', 'zero à esquerda');
igual(novoCodigo(() => 0.999999999), '999999', 'nunca 7 dígitos');

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

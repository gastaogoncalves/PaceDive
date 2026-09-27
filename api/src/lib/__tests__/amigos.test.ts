// Regras do hub de amigos: código, quem aceita, contas de treino.

import {
  amizadeEntre,
  inicioDaSemana,
  normalizarCodigo,
  novoCodigoDeAmigo,
  outroLado,
  podeAceitar,
  semanasSeguidas,
  treinosNaSemana,
} from '../amigos';

let falhas = 0;
function igual<T>(obtido: T, esperado: T, descricao: string) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${descricao}${ok ? '' : `  esperado=${JSON.stringify(esperado)} obtido=${JSON.stringify(obtido)}`}`);
}

console.log('--- código ---');
igual(novoCodigoDeAmigo(() => 0).length, 6, 'seis caracteres');
igual(/[01IOL]/.test(novoCodigoDeAmigo(() => 0.5) + novoCodigoDeAmigo(() => 0.999)), false, 'sem letras que confundem');
igual(normalizarCodigo(' abc-12 3 '), 'ABC123', 'maiúsculas, sem espaço e traço');

console.log('\n--- amizade ---');
const a = { id: 1, fromId: 10, toId: 20, status: 'pendente' };
igual(outroLado(a, 10), 20, 'o outro, visto de quem pediu');
igual(outroLado(a, 20), 10, 'o outro, visto do convidado');
igual(podeAceitar(a, 20), true, 'convidado aceita');
igual(podeAceitar(a, 10), false, 'quem pediu não aceita o próprio pedido');
igual(podeAceitar({ ...a, status: 'aceita' }, 20), false, 'aceita não se aceita de novo');
igual(amizadeEntre([a], 20, 10)?.id, 1, 'acha nas duas direções');
igual(amizadeEntre([a], 10, 30), undefined, 'estranho não é amigo');

console.log('\n--- treino ---');
igual(inicioDaSemana('2026-09-30'), '2026-09-27', 'domingo da semana');
igual(treinosNaSemana(['2026-09-26', '2026-09-28', '2026-09-28', '2026-09-30'], '2026-09-30'), 2, 'dias diferentes da semana');
igual(semanasSeguidas(['2026-09-28', '2026-09-22', '2026-09-15'], '2026-09-30'), 3, 'três semanas seguidas');
igual(semanasSeguidas(['2026-09-22', '2026-09-15'], '2026-09-30'), 2, 'semana atual sem treino não quebra');
igual(semanasSeguidas(['2026-09-28', '2026-09-15'], '2026-09-30'), 1, 'semana em branco quebra');

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

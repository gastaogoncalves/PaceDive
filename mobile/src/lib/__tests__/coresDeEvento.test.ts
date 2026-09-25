// Cor do compromisso: lembrar a do tipo, e traduzir o hex guardado pro tema
// de agora (inclusive o âmbar antigo, que virou petróleo).

import { corDoTipo, corNaTela, corPadraoDoTipo, nomeDaCor } from '../coresDeEvento';
import { PALETA_CLARA as claro, PALETA_ESCURA as escuro } from '../../theme/paletas';
import type { AppEvent } from '../../data/types';

let falhas = 0;
function igual<T>(obtido: T, esperado: T, descricao: string) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${descricao}${ok ? '' : `  esperado=${JSON.stringify(esperado)} obtido=${JSON.stringify(obtido)}`}`);
}

const ev = (id: number, type: string, color: string | null): AppEvent => ({
  id, type, color, title: 't', date: '2026-09-25', time: null, repeat: 'nenhum',
});

console.log('--- nome da cor ---');
igual(nomeDaCor(claro.blue), 'blue', 'azul do tema claro');
igual(nomeDaCor(escuro.blue.toLowerCase()), 'blue', 'azul do escuro, minúsculo');
igual(nomeDaCor(claro.warning), 'teal', 'âmbar antigo vira petróleo');
igual(nomeDaCor('#123456'), null, 'hex desconhecido');
igual(nomeDaCor(null), null, 'sem cor');

console.log('\n--- cor na tela segue o tema de agora ---');
igual(corNaTela(ev(1, 'reuniao', escuro.violet), claro), claro.violet, 'marcado no escuro, visto no claro');
igual(corNaTela(ev(1, 'entrega', escuro.warning), claro), claro.teal, 'âmbar antigo aparece como petróleo');
igual(corNaTela(ev(1, 'prova', null), claro), claro.danger, 'sem cor: a do tipo');
igual(corNaTela(ev(1, 'x', '#123456'), claro), '#123456', 'hex desconhecido fica como está');

console.log('\n--- lembrar a cor do tipo ---');
const eventos = [
  ev(1, 'reuniao', claro.blue),
  ev(2, 'Dentista', claro.pink),
  ev(3, 'reuniao', claro.green),
  ev(4, 'reuniao', null),
];
igual(corDoTipo(eventos, 'reuniao'), 'green', 'a escolha mais recente do tipo vence');
igual(corDoTipo(eventos, ' dentista '), 'pink', 'tipo escrito à mão, sem ligar pra maiúscula e espaço');
igual(corDoTipo(eventos, 'prova'), null, 'tipo sem histórico');
igual(corDoTipo(eventos, 'reuniao', 3), 'blue', 'editando um, ignora a cor dele mesmo');
igual(corPadraoDoTipo('prova'), 'danger', 'prova começa vermelha');
igual(corPadraoDoTipo('dentista'), 'blue', 'tipo novo começa azul');

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

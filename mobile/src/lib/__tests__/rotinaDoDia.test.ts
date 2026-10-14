import assert from 'node:assert/strict';
import { ARQUIVO_VAZIO, alternar, horaDe, itensDaRotina, juntarMarcados, rotinaDeHoje } from '../rotinaDoDia';

const ev = (id: number, title: string, time: string | null, repeat = 'diaria', date = '2026-10-01') => ({ id, title, time, repeat, date });
const cor = () => '#2A9D8F';

// só "Todo dia" que já começou entra
const itens = itensDaRotina(
  [ev(1, 'Creatina', '08:00'), ev(2, 'Creatina', '20:00'), ev(3, 'Dentista', '15:00', 'nenhum'), ev(4, 'Água', null), ev(5, 'Futuro', '09:00', 'diaria', '2026-10-20')],
  '2026-10-14',
  cor,
);
assert.deepEqual(itens.map((i) => i.eventId), [4, 1, 2], 'sem hora primeiro, depois pela hora; sem avulso nem futuro');

assert.equal(horaDe('7h30'), 7);
assert.equal(horaDe('19:00'), 19);
assert.equal(horaDe(null), null);

// manhã até 11:59 (e sem hora), tarde do meio-dia em diante
let arq = { ...ARQUIVO_VAZIO, itens };
let r = rotinaDeHoje(arq, '2026-10-14');
assert.deepEqual(r.manha.map((i) => i.eventId), [4, 1]);
assert.deepEqual(r.tarde.map((i) => i.eventId), [2]);
assert.deepEqual([r.feitos, r.total], [0, 3]);

// marcar e desmarcar, com fila pro servidor (a última vale)
arq = alternar(arq, 1, '2026-10-14');
r = rotinaDeHoje(arq, '2026-10-14');
assert.equal(r.feitos, 1);
assert.ok(r.manha.find((i) => i.eventId === 1)!.feito);
arq = alternar(arq, 1, '2026-10-14');
assert.equal(rotinaDeHoje(arq, '2026-10-14').feitos, 0);
assert.deepEqual(arq.pendentes, [{ eventId: 1, date: '2026-10-14', feito: false }]);

// amanhã começa tudo desmarcado
arq = alternar(arq, 2, '2026-10-14');
assert.equal(rotinaDeHoje(arq, '2026-10-15').feitos, 0);

// o servidor + a fila: a fila vence; dias velhos saem
const junto = juntarMarcados(
  { ...arq, pendentes: [{ eventId: 4, date: '2026-10-14', feito: false }] },
  [{ eventId: 4, date: '2026-10-14' }, { eventId: 1, date: '2026-10-14' }, { eventId: 1, date: '2026-09-01' }],
  '2026-10-14',
  '2026-10-07',
);
assert.deepEqual(junto.marcados, { '2026-10-14': [1] });

console.log('rotinaDoDia.test: ok');

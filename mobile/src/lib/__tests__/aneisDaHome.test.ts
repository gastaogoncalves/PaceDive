import assert from 'node:assert/strict';
import { aneisDaHome, type DadosDosAneis } from '../aneisDaHome';

const base: DadosDosAneis = {
  tarefasDeHoje: [{ done: true }, { done: false }, { done: false }, { done: false }],
  treinosNaSemana: 2,
  metaSemanal: 3,
  compromissosDeHoje: [{ time: '08:00' }, { time: '18:00' }, { time: null }],
  agora: '15:58',
  gastosDoMes: 620,
  entradasDoMes: 1000,
  valoresOcultos: false,
};

const [t, tr, ag, fi] = aneisDaHome(base);
assert.deepEqual([t.texto, t.cor], ['1/4', 'progresso']);
assert.equal(t.fracao, 0.25);
assert.deepEqual([tr.texto, tr.cor], ['2/3', 'progresso']);
// "dia todo" não passou ainda; 08:00 sim, 18:00 não
assert.equal(ag.texto, '1/3');
assert.deepEqual([fi.texto, fi.cor], ['62%', 'gasto']);
assert.equal(fi.fracao, 0.62);

// cheio fica verde
const cheio = aneisDaHome({ ...base, tarefasDeHoje: [{ done: true }], treinosNaSemana: 4 });
assert.equal(cheio[0].cor, 'feito');
assert.deepEqual([cheio[1].texto, cheio[1].fracao, cheio[1].cor], ['4/3', 1, 'feito']);

// sem dado: traço e anel vazio
const nada = aneisDaHome({ ...base, tarefasDeHoje: [], compromissosDeHoje: [], entradasDoMes: 0, metaSemanal: null, treinosNaSemana: 0 });
assert.deepEqual(nada.map((a) => a.texto), ['—', '0', '—', '—']);
assert.ok(nada.every((a) => a.fracao === 0));

// gasto acima do que entrou: o texto diz, o anel para no cheio e continua vermelho
const estourou = aneisDaHome({ ...base, gastosDoMes: 1300 })[3];
assert.deepEqual([estourou.texto, estourou.fracao, estourou.cor], ['130%', 1, 'gasto']);

// valores escondidos: a proporção some
assert.equal(aneisDaHome({ ...base, valoresOcultos: true })[3].texto, '—');

console.log('aneisDaHome.test: ok');

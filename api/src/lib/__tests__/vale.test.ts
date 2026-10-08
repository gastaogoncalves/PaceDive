import assert from 'node:assert/strict';
import { saldoDosVales } from '../vale';

// crédito soma, gasto tira, cada benefício no seu saldo
assert.deepEqual(
  saldoDosVales([
    { beneficio: 'VA', tipo: 'credito', amount: '800.00' },
    { beneficio: 'VA', tipo: 'gasto', amount: '120.35' },
    { beneficio: 'VR', tipo: 'credito', amount: 600 },
    { beneficio: 'VR', tipo: 'gasto', amount: '32.10' },
    { beneficio: 'VR', tipo: 'gasto', amount: '0.10' },
  ]),
  { VA: 679.65, VR: 567.8 },
);
// sem erro de ponto flutuante (0,1 + 0,2)
assert.deepEqual(
  saldoDosVales([
    { beneficio: 'VA', tipo: 'credito', amount: '0.10' },
    { beneficio: 'VA', tipo: 'credito', amount: '0.20' },
  ]).VA,
  0.3,
);
// gastar mais do que tem fica negativo (não esconde)
assert.equal(saldoDosVales([{ beneficio: 'VR', tipo: 'gasto', amount: '15' }]).VR, -15);
// lixo não conta
assert.deepEqual(saldoDosVales([{ beneficio: 'XX', tipo: 'credito', amount: '10' }]), { VA: 0, VR: 0 });

console.log('vale.test ok');

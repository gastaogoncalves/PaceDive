import assert from 'node:assert/strict';
import { FUNDO_PADRAO, FUNDOS, lerFundo, opacidadeDoFundo } from '../fundoDoWidget';

// padrão = branco, menos transparente (pedido do dono)
assert.equal(FUNDO_PADRAO, 'branco');
assert.equal(opacidadeDoFundo(lerFundo(undefined)), 0.85);
assert.equal(lerFundo('qualquer'), 'branco');
assert.equal(lerFundo('vidro'), 'vidro');
// do mais transparente ao sólido, sempre subindo
const ops = FUNDOS.map((f) => f.opacidade);
assert.deepEqual([...ops].sort((a, b) => a - b), ops);
assert.equal(ops[ops.length - 1], 1);

console.log('fundoDoWidget.test ok');

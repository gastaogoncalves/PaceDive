import assert from 'node:assert/strict';
import { proximaViagem } from '../bordaQueBrilha';
import { volumeDaFala } from '../../data/ouvindo';

// sorteio fixo pra poder conferir
const fixo = (v: number) => () => v;

// fica sempre dentro da tela e dos limites
for (let i = 0; i < 500; i++) {
  const de = Math.random();
  for (const ouvindo of [false, true]) {
    const v = proximaViagem(de, ouvindo);
    assert.ok(v.ate >= 0 && v.ate <= 1, 'dentro da tela');
    assert.ok(Math.abs(v.ate - de) >= 0.25 - 1e-9, `anda o bastante (${de} → ${v.ate})`);
    assert.ok(v.brilho > 0 && v.brilho <= 1);
    assert.ok(v.tamanho > 0.15 && v.tamanho < 0.6);
  }
}

// parado é devagar; ouvindo é rápido e mais aceso
const calmo = proximaViagem(0, false, fixo(0.9));
const agitado = proximaViagem(0, true, fixo(0.9));
assert.ok(calmo.duracao >= 3800, 'parado leva segundos');
assert.ok(agitado.duracao <= 1800, 'ouvindo corre');
assert.ok(agitado.brilho > calmo.brilho, 'ouvindo brilha mais');

// destino perto demais é empurrado pra longe
const perto = proximaViagem(0.5, false, fixo(0.55));
assert.ok(Math.abs(perto.ate - 0.5) >= 0.25, 'não fica no lugar');

// volume da fala: silêncio apaga, fala alta acende tudo, nunca passa de 0–1
assert.equal(volumeDaFala(-2), 0);
assert.equal(volumeDaFala(1), 0);
assert.ok(volumeDaFala(5) > 0.4 && volumeDaFala(5) < 0.7);
assert.equal(volumeDaFala(10), 1);

console.log('bordaQueBrilha.test: ok');

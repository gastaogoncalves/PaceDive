// "Simular rota" do Contador: média medida, volta, trechos juntados e distância.

import { simularRota } from '../simulacao';
import type { Registro } from '../contador';
import type { Lugar } from '../lugares';

let falhas = 0;
function igual<T>(obtido: T, esperado: T, descricao: string) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${descricao}${ok ? '' : `  esperado=${JSON.stringify(esperado)} obtido=${JSON.stringify(obtido)}`}`);
}

const MIN = 60_000;
let id = 0;
const R = (label: string, min: number, mode: Registro['mode'] = null, segments: Registro['segments'] = null): Registro => ({
  id: ++id,
  label,
  startedAt: `2026-09-${String(10 + id).padStart(2, '0')}T08:00:00Z`,
  seconds: min * 60,
  millis: min * MIN,
  mode,
  segments,
});

const registros: Registro[] = [
  R('Casa → Trabalho', 20, 'moto'),
  R('Casa → Trabalho', 30, 'moto'),
  R('Trabalho → Academia', 12, 'a_pe'),
  R('Casa → Faculdade', 50, 'trem', [
    { ate: 'Estação', ms: 10 * MIN, meio: 'moto' },
    { ate: null, ms: 40 * MIN, meio: 'trem' },
  ]),
];

igual(simularRota(registros, [], 'casa', 'trabalho', 'moto'), { fonte: 'medido', ms: 25 * MIN, vezes: 2 }, 'rota medida: a média');
igual(simularRota(registros, [], 'Casa', 'Trabalho', 'carro')?.fonte, undefined, 'outro meio, sem lugares: sem estimativa');
igual(simularRota(registros, [], 'Trabalho', 'Casa', null), { fonte: 'volta', ms: 25 * MIN, vezes: 2 }, 'só a volta medida');

const juntada = simularRota(registros, [], 'Casa', 'Academia', null);
igual(juntada?.fonte, 'trechos', 'Casa → Academia junta dois trechos');
igual(juntada?.ms, 37 * MIN, 'Casa → Trabalho (25) + Trabalho → Academia (12)');

const peloTrem = simularRota(registros, [], 'Estação', 'Faculdade', null);
igual(peloTrem, { fonte: 'trechos', ms: 40 * MIN, partes: [{ de: 'Estação', para: 'Faculdade', meio: 'trem', ms: 40 * MIN }] }, 'trecho marcado no caminho vale sozinho');

const lugares: Lugar[] = [
  { id: 1, nome: 'Minha casa', lat: -23.5503, lng: -46.6339, raio: 150 },
  { id: 2, nome: 'MASP', lat: -23.5614, lng: -46.6559, raio: 150 },
];
const dist = simularRota([], lugares, 'Minha casa', 'MASP', 'a_pe');
igual(dist?.fonte, 'distancia', 'sem medição: pela distância');
if (dist?.fonte === 'distancia') {
  igual(dist.km > 3 && dist.km < 4, true, `~2,5 km em linha reta vira ~3,4 km de rua (${dist.km.toFixed(2)})`);
  igual(Math.round(dist.ms / MIN) > 40 && Math.round(dist.ms / MIN) < 50, true, 'a pé: uns 45 min');
}
igual(simularRota(registros, lugares, 'Casa', 'Casa', null), null, 'mesmo lugar: nada');

if (falhas) {
  console.log(`\n${falhas} falha(s)`);
  process.exit(1);
}

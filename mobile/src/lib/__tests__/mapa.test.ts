// Trajeto gravado (filtro, simplificação) e o mapa da rota (projeção,
// enquadramento, tiles e mapa de calor).

import { juntarPonto, simplificar, trajetoParaSalvar, metrosEntre, type Ponto, type PontoNoTempo } from '../trajeto';
import { doToque, enquadrar, mapaDeCalor, metrosPorPixel, naTela, tilesDaVista } from '../mapa';

let falhas = 0;
function igual<T>(obtido: T, esperado: T, descricao: string) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${descricao}${ok ? '' : `  esperado=${JSON.stringify(esperado)} obtido=${JSON.stringify(obtido)}`}`);
}

// Um passo de ~11 m pro norte em latitude.
const PASSO = 0.0001;

console.log('--- gravar ---');
{
  let l: PontoNoTempo[] = [];
  l = juntarPonto(l, { lat: -23.5, lng: -46.6, precisao: 10, em: 1000 });
  l = juntarPonto(l, { lat: -23.5 + PASSO * 0.3, lng: -46.6, precisao: 10, em: 2000 });
  igual(l.length, 1, 'andou ~3 m (parado no farol): não entra');
  l = juntarPonto(l, { lat: -23.5 + PASSO * 5, lng: -46.6, precisao: 300, em: 3000 });
  igual(l.length, 1, 'leitura com erro de 300 m: não entra');
  l = juntarPonto(l, { lat: -23.5 + PASSO * 5, lng: -46.6, precisao: 15, em: 4000 });
  igual(l.length, 2, 'andou 55 m com leitura boa: entra');
  l = juntarPonto(l, { lat: -23.5 + PASSO * 9, lng: -46.6, precisao: 15, em: 3500 });
  igual(l.length, 2, 'leitura atrasada (hora anterior): não entra');
}

console.log('--- simplificar ---');
{
  const reta: Ponto[] = Array.from({ length: 200 }, (_, i) => [-23.5 + i * PASSO, -46.6]);
  igual(simplificar(reta, 8).length, 2, '200 pontos numa reta viram 2');
  const L: Ponto[] = [...reta, ...Array.from({ length: 100 }, (_, i): Ponto => [-23.5 + 199 * PASSO, -46.6 + (i + 1) * PASSO])];
  const s = simplificar(L, 8);
  igual(s.length, 3, 'um "L" guarda a quina (3 pontos)');
  igual(s[1], reta[199], 'a quina certa');
  const t = Array.from({ length: 10 }, (_, i): PontoNoTempo => ({ lat: -23.5 + i * PASSO * 2, lng: -46.6 + (i % 2) * PASSO, em: i * 1000 }));
  const salvo = trajetoParaSalvar(t, 2000, 6000)!;
  igual(salvo[0][0], -23.5, 'pega pontos de até 1 min antes do início (o GPS demora a achar)');
  igual(salvo[salvo.length - 1][0], Math.round((-23.5 + 6 * PASSO * 2) * 1e5) / 1e5, 'corta na chegada');
  igual(trajetoParaSalvar(t.slice(0, 1), 0, 9e9), null, 'um ponto só: sem trajeto');
  igual(Math.round(metrosEntre({ lat: -23.5, lng: -46.6 }, { lat: -23.5 + PASSO, lng: -46.6 })), 11, '0,0001° de latitude ≈ 11 m');
}

console.log('--- mapa ---');
{
  const casa: Ponto = [-23.5225, -46.1883];
  const fatec: Ponto = [-23.5163, -46.1893];
  const v = enquadrar([casa, fatec], 360, 240)!;
  const a = naTela(v, casa);
  const b = naTela(v, fatec);
  const dentro = (p: { x: number; y: number }) => p.x >= 0 && p.x <= 360 && p.y >= 0 && p.y <= 240;
  igual(dentro(a) && dentro(b), true, 'os dois pontos cabem na caixa');
  igual(b.y < a.y, true, 'norte fica pra cima');
  igual(Math.abs((a.y + b.y) / 2 - 120) < 1, true, 'centralizado');
  igual(v.zoom <= 17, true, 'zoom não passa de 17');
  const volta = doToque(v, a.x, a.y);
  igual(Math.abs(volta[0] - casa[0]) < 1e-9 && Math.abs(volta[1] - casa[1]) < 1e-9, true, 'tocar no ponto devolve o mesmo lugar');
  const um = enquadrar([casa], 360, 240)!;
  igual(Math.round(metrosPorPixel(um) * 360) >= 600, true, 'um ponto só: mostra pelo menos 600 m em volta');
  const tiles = tilesDaVista(v);
  const cobre = tiles.some((t) => t.left <= 0 && t.top <= 0) && tiles.some((t) => t.left + t.tamanho >= 360 && t.top + t.tamanho >= 240);
  igual(cobre, true, 'os tiles cobrem a caixa inteira');
  igual(new Set(tiles.map((t) => t.chave)).size, tiles.length, 'sem tile repetido');
}

console.log('--- mapa de calor ---');
{
  // A mesma rua 3 vezes, com o GPS variando uns 5 m pro lado; uma vez por
  // outro caminho no fim.
  const rua = (desvio: number, n = 60): Ponto[] => Array.from({ length: n }, (_, i) => [-23.5 + i * PASSO, -46.6 + desvio]);
  const outra: Ponto[] = [...rua(0, 30), ...Array.from({ length: 30 }, (_, i): Ponto => [-23.5 + 29 * PASSO, -46.6 + (i + 1) * PASSO])];
  const calor = mapaDeCalor([rua(0), rua(0.00004), rua(-0.00004), outra], 25);
  const max = Math.max(...calor.map((c) => c.vezes));
  igual(max, 4, 'o começo em comum aparece nas 4 viagens (uma linha só, não 4)');
  igual(calor.some((c) => c.vezes === 3), true, 'o resto da rua: 3 viagens');
  igual(calor.some((c) => c.vezes === 1), true, 'o desvio: 1 viagem');
  igual(calor.length <= 4, true, `linhas contínuas, não pedacinhos (${calor.length} linhas)`);
  igual(calor[calor.length - 1].vezes, 4, 'o mais feito sai por último (desenhado por cima)');
  const vaiVolta = mapaDeCalor([[...rua(0), ...rua(0).reverse()]], 25);
  igual(Math.max(...vaiVolta.map((c) => c.vezes)), 1, 'ida e volta na mesma viagem conta 1');
  igual(mapaDeCalor([], 25), [], 'sem trajeto, sem calor');
}

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

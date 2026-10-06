import { roteiroDaAgua, saida } from '../aguaFisica';

let falhas = 0;
function igual<T>(obtido: T, esperado: T, descricao: string) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${descricao}${ok ? '' : ` — veio ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`}`);
}

igual(saida(0), 0, 'curva começa em 0');
igual(saida(1), 1, 'curva termina em 1');
igual(saida(0.5) > 0.85, true, 'SAIDA: rápida no começo (passa de 85% na metade)');

const D = 70, N = 24;
const abrir = roteiroDaAgua({ tipo: 'abrir', distancia: 375, duracaoMs: 460 }, { diametro: D, colunas: N, amplitude: 0.12 });
const maior = Math.max(...abrir.alturas.flat().map(Math.abs));
igual(maior <= 0.12 * D + 1e-9 && maior > 0.1 * D, true, 'a maior onda fica na amplitude pedida (12% do diâmetro)');
igual(abrir.tempos[0], 0, 'roteiro começa em 0');
igual(abrir.tempos[abrir.tempos.length - 1], 1, 'roteiro termina em 1');
igual(abrir.alturas.length, N, 'uma linha por coluna');
const ultimo = abrir.alturas.map((c) => c[c.length - 1]);
igual(Math.max(...ultimo.map(Math.abs)) < 0.12 * D * 0.15, true, 'no fim a água já acalmou (menos de 15% da onda)');
// volume: o que sobe de um lado desce do outro
const meio = Math.floor(abrir.tempos.length / 3);
const soma = abrir.alturas.reduce((s, c) => s + c[meio], 0);
igual(Math.abs(soma) < 1e-6 * D * N + 1e-6, true, 'volume constante');
// lado: ao abrir (anda pra esquerda e freia), em algum momento a água sobe à esquerda
const esq = abrir.alturas[0], dir = abrir.alturas[N - 1];
igual(esq.some((h, k) => h > 0.05 * D && dir[k] < 0), true, 'abrir: a água sobe do lado esquerdo em algum momento');
// fechar é o espelho de abrir no começo
const fechar = roteiroDaAgua({ tipo: 'fechar', distancia: 375, duracaoMs: 320 }, { diametro: D, colunas: N, amplitude: 0.1 });
igual(fechar.alturas[N - 1].some((h, k) => h > 0.04 * D && fechar.alturas[0][k] < 0), true, 'fechar: a água sobe do lado direito em algum momento');
// montou tarde: o roteiro começa depois, e o que sobra é menor
const tarde = roteiroDaAgua({ tipo: 'abrir', distancia: 375, duracaoMs: 460 }, { diametro: D, colunas: N, amplitude: 0.12, desdeMs: 1200 });
igual(Math.max(...tarde.alturas.flat().map(Math.abs)) < maior, true, 'medalha que aparece depois pega só o resto do balanço');

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

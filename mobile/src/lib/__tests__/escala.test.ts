// Escala do eixo Y dos gráficos.
//
// Isto é testado porque a versão anterior dos gráficos não tinha eixo nenhum:
// as colunas eram desenhadas em proporção ao maior valor e ponto final. Sem
// escala, "essa barra é o dobro daquela" era tudo que dava pra saber — e quando
// o eixo apareceu, ele precisava de marcas que uma pessoa lê (100, 200, 300),
// não as que saem da divisão (137, 274, 411).

import { caminhoSuave, escala, curto, fatiaNoPonto } from '../escala';

let falhas = 0;

function ok(condicao: boolean, descricao: string, detalhe = '') {
  if (!condicao) falhas++;
  console.log(`${condicao ? 'OK  ' : 'ERRO'} ${descricao}${detalhe ? `  ${detalhe}` : ''}`);
}

const ALTURA = 220;

console.log('--- marcas redondas ---');
{
  const e = escala([137, 274, 411], ALTURA);
  const passo = e.marcas[1] - e.marcas[0];
  ok(
    [1, 2, 5].includes(passo / Math.pow(10, Math.floor(Math.log10(passo)))),
    'o passo é 1, 2 ou 5 vezes potência de dez',
    `passo=${passo}`,
  );
  ok(e.teto >= 411, 'o teto cobre o maior valor', `teto=${e.teto}`);
  ok(e.marcas.length >= 3 && e.marcas.length <= 7, 'entre 3 e 7 marcas', `${e.marcas.length}`);
}

console.log('\n--- o topo nunca corta o dado ---');
for (const maior of [1, 7, 49, 155.69, 999, 1000, 3801.5, 47000]) {
  const e = escala([maior], ALTURA);
  ok(e.y(maior) >= 0, `maior=${maior} fica dentro do desenho`, `y=${e.y(maior).toFixed(1)}`);
  ok(e.teto >= maior, `maior=${maior} cabe abaixo do teto`, `teto=${e.teto}`);
}

console.log('\n--- valor negativo empurra o piso pra baixo ---');
{
  const e = escala([3800, -1200], ALTURA);
  ok(e.piso <= -1200, 'o piso alcança o negativo', `piso=${e.piso}`);
  // Em SVG o y cresce pra BAIXO: abaixo da linha do zero é y MAIOR.
  ok(e.y(-1200) > e.y(0), 'o negativo desenha abaixo da linha do zero', `y=${e.y(-1200).toFixed(1)} vs base=${e.y(0).toFixed(1)}`);
  ok(e.marcas.includes(0), 'o zero é uma das marcas');
  ok(e.base > 0 && e.base < ALTURA, 'a linha do zero fica dentro do desenho', `base=${e.base.toFixed(1)}`);
}

console.log('\n--- tudo zero não quebra ---');
{
  const e = escala([0, 0, 0], ALTURA);
  ok(Number.isFinite(e.teto) && e.teto > 0, 'o teto é um número positivo', `teto=${e.teto}`);
  ok(Number.isFinite(e.y(0)), 'y(0) é um número', `${e.y(0)}`);
  ok(e.marcas.every((m: number) => Number.isFinite(m)), 'nenhuma marca é NaN');
}

console.log('\n--- lista vazia não quebra ---');
{
  const e = escala([], ALTURA);
  ok(Number.isFinite(e.teto) && e.teto > 0, 'teto finito com lista vazia', `teto=${e.teto}`);
  ok(e.marcas.length > 0, 'ainda produz marcas', `${e.marcas.length}`);
}

console.log('\n--- o zero fica no fundo quando não há negativo ---');
{
  const e = escala([10, 20], ALTURA);
  ok(Math.abs(e.base - e.y(0)) < 1e-9, 'base é y(0)');
  ok(e.piso === 0, 'piso é zero', `piso=${e.piso}`);
}

console.log('\n--- a curva não passa do ponto ---');
{
  // Amostra cada trecho de Bézier e confere que a curva fica ENTRE os dois
  // pontos que ela liga. Foi a propriedade que faltava: a Catmull-Rom
  // mergulhava 5,9px abaixo do zero quando a série saía de 0 e dava um salto.
  const series: number[][] = [
    [0, 0, 800, 900],        // o caso do relato: sai de zero e salta
    [0, 900, 0, 900],        // zigue-zague encostando no zero
    [500, 500, 500],         // plana
    [100, 3000, 120, 90, 0], // pico isolado
    [0, 0, 0, 1200],         // salto no último ponto
  ];

  for (const valores of series) {
    const base = 300;
    const pts = valores.map((v, i) => ({ x: i * 40, y: base - v * 0.1 }));
    const nums = (caminhoSuave(pts).match(/-?[0-9.]+/g) ?? []).map(Number);

    let fora = 0;
    let x0 = nums[0];
    let y0 = nums[1];
    for (let i = 2; i + 5 < nums.length + 1; i += 6) {
      const [, c1y, , c2y, x3, y3] = nums.slice(i, i + 6);
      const lo = Math.min(y0, y3);
      const hi = Math.max(y0, y3);
      for (let t = 0; t <= 1.0001; t += 0.02) {
        const y = (1 - t) ** 3 * y0 + 3 * (1 - t) ** 2 * t * c1y + 3 * (1 - t) * t ** 2 * c2y + t ** 3 * y3;
        if (y < lo - 0.01 || y > hi + 0.01) fora++;
      }
      x0 = x3;
      y0 = y3;
    }
    void x0;
    ok(fora === 0, `[${valores.join(', ')}] não sai do intervalo entre os pontos`, `${fora} amostras fora`);
  }
}

console.log('\n--- o toque na rosca acerta a fatia certa ---');
{
  // Rosca de 180px: centro 90, raio 77, espessura 26 -> anel de 64 a 90.
  // Três fatias: 50% (topo até as 6h, lado direito), 25%, 25%.
  const c = 90, r = 77, esp = 26;
  const valores = [50, 25, 25];
  const casos: [string, number, number, number | null][] = [
    ['no buraco do meio: NENHUMA (era o toque fantasma)', c, c, null],
    ['perto do meio, ainda no buraco', c + 20, c, null],
    ['fora da rosca', c + 200, c, null],
    ['às 3h, no anel: primeira fatia (0-50%)', c + r, c, 0],
    // 9h cravado é a DIVISA entre a 2ª e a 3ª (75%) — ambíguo. 9h30 = 80%.
    ['às 9h30, no anel: terceira fatia (75-100%)', c - 73, c - 24, 2],
    ['às 6h e pouco, no anel: segunda fatia (50-75%)', c - 10, c + r, 1],
  ];
  for (const [nome, x, y, esperado] of casos) {
    const obtido = fatiaNoPonto(x, y, c, r, esp, valores);
    ok(obtido === esperado, nome, `-> ${obtido}`);
  }
}

console.log('\n--- número curto, que é o que cabe no eixo ---');
{
  const casos: [number, string][] = [
    [0, '0'],
    [950, '950'],
    [1000, '1 mil'],
    [1200, '1,2 mil'],
    [15000, '15 mil'],
    [1_500_000, '1,5 mi'],
  ];
  for (const [entrada, esperado] of casos) {
    const obtido = curto(entrada);
    ok(obtido === esperado, `curto(${entrada})`, `-> "${obtido}" (esperado "${esperado}")`);
  }
}

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

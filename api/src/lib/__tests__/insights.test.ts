import { gerarInsights, produtoParaComparavel, type HistoricoItem, type ItemComparavel } from '../insights';
import { entenderProduto, precoPorBase } from '../produto';

// Os casos com descrição esquisita não são inventados: saíram de uma nota real
// do Gastão, de 100 itens, que foi onde a primeira versão mostrou suas falhas.

let falhas = 0;
const ok = (rot: string, cond: boolean, extra = '') => {
  if (!cond) falhas++;
  console.log(`${cond ? 'OK  ' : 'ERRO'} ${rot}${extra ? '  ' + extra : ''}`);
};

const comparavel = (desc: string, vu: number, qtd = 1): ItemComparavel => {
  const p = entenderProduto(desc);
  return produtoParaComparavel(p, vu, precoPorBase(p, vu), qtd);
};

const hist = (desc: string, vu: number, date: string, chave?: string): HistoricoItem => {
  const p = entenderProduto(desc);
  return {
    cluster: p.cluster!,
    marca: p.marca,
    valorUnitario: vu,
    precoBase: precoPorBase(p, vu),
    date,
    descricao: desc,
    tamanho: p.tamanho ? `${p.tamanho.valor}${p.tamanho.unidade}` : null,
    quantidadeBase: p.quantidadeBase,
    chave: chave ?? null,
  };
};

console.log('--- o cenario que o Gastao descreveu ---');
const i1 = gerarInsights(
  [comparavel('LEITE JUSSARA INTEGRAL 1L', 4.17)],
  [hist('LEITE ITALAC INT 1L', 4.0, '2026-09-01')],
);
console.log('   ' + i1[0].texto);
ok('detectou que ficou mais caro', i1[0].tipo === 'mais_caro');
ok('a diferenca e de 17 centavos', i1[0].texto.includes('17 centavos'));
ok('menciona a troca de marca', i1[0].texto.includes('italac') && i1[0].texto.includes('jussara'));

console.log('\n--- ficou mais barato ---');
const i2 = gerarInsights(
  [comparavel('LEITE ITALAC INT 1L', 3.5)],
  [hist('LEITE JUSSARA INTEGRAL 1L', 4.17, '2026-09-01')],
);
console.log('   ' + i2[0].texto);
ok('detectou que ficou mais barato', i2[0].tipo === 'mais_barato');

console.log('\n--- a nota NAO se compara consigo mesma ---');
const CHAVE = '3'.repeat(44);
const mesmaNota = gerarInsights(
  [comparavel('BAT PALHA MEGA 100G', 4.29)],
  [hist('BAT MAIS BATATA 2kg', 19.9, '2025-09-04', CHAVE)],
  { chaveAtual: CHAVE },
);
ok('ler a mesma nota duas vezes nao gera insight', mesmaNota.length === 0);

console.log('\n--- produtos de tamanho incompativel nao se comparam ---');
const chaDiferente = gerarInsights(
  [comparavel('CHA MATTE LEAO 250G', 8.99)],
  [hist('CHA LEAO 16G 10SQ', 12.0, '2025-09-04')],
);
ok('sache de 16g nao vira referencia pra 250g', chaDiferente.length === 0, '15x de diferenca');

console.log('\n--- batata palha e batata de 2kg sao produtos diferentes ---');
const p1 = entenderProduto('BAT PALHA MEGA 100G');
const p2 = entenderProduto('BAT MAIS BATATA 2kg');
ok('clusters distintos', p1.cluster !== p2.cluster, `${p1.cluster} vs ${p2.cluster}`);

console.log('\n--- creme de leite, ricota e creme dental nao se misturam ---');
const cremes = ['CR LEITE PIRAC 200G', 'CR RIC IPA LIG 400G', 'CR D ORAL 70G 4 EM 1'].map(
  (d) => entenderProduto(d).cluster,
);
console.log('   ' + cremes.join('  |  '));
ok('tres grupos diferentes', new Set(cremes).size === 3);

console.log('\n--- no maximo 5 de cada lado ---');
const muitos = Array.from({ length: 12 }, (_, n) => comparavel(`ARROZ TIPO${n} CAMIL 1kg`, 10 + n));
const historicoMuitos = Array.from({ length: 12 }, (_, n) =>
  hist(`ARROZ TIPO${n} TIO JOAO 1kg`, 5, '2026-08-01'),
);
const limitado = gerarInsights(muitos, historicoMuitos);
ok('cortou em 5 encarecimentos', limitado.filter((i) => i.tipo === 'mais_caro').length === 5);

console.log('\n--- ordena pelo IMPACTO em reais, nao pelo percentual ---');
// tempero: +40% mas 60g -> centavos. carne: +10% mas 3kg -> alguns reais.
const impacto = gerarInsights(
  [comparavel('TEMP SAZON 60G FGO', 7.0), comparavel('FILEZINHO AURORA 1kg', 25.3, 3)],
  [hist('TEMP SAZON 60G FGO', 5.0, '2026-08-01'), hist('FILEZINHO AURORA 1kg', 23.0, '2026-08-01')],
);
console.log('   1o: ' + impacto[0].texto);
ok('a carne (3kg) vem antes do tempero (60g)', impacto[0].descricao.includes('FILEZINHO'));

console.log('\n--- variacao minima nao vira alerta ---');
const ruido = gerarInsights(
  [comparavel('LEITE ITALAC INT 1L', 4.02)],
  [hist('LEITE ITALAC INT 1L', 4.0, '2026-09-01')],
);
ok('0,5% de diferenca e ignorado como ruido', ruido.length === 0);

console.log('\n--- primeira compra nao vira card ---');
const primeira = gerarInsights([comparavel('LEITE ITALAC INT 1L', 4.0)], []);
ok('sem historico, sem insight', primeira.length === 0);

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHAS`);
process.exit(falhas === 0 ? 0 : 1);

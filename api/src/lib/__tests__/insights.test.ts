import { gerarInsights, type HistoricoItem, type ItemComparavel } from '../insights';
import { entenderProduto, precoPorBase } from '../produto';

let falhas = 0;
const ok = (rot: string, cond: boolean, extra = '') => {
  if (!cond) falhas++;
  console.log(`${cond ? 'OK  ' : 'ERRO'} ${rot}${extra ? '  ' + extra : ''}`);
};

const comparavel = (desc: string, vu: number): ItemComparavel => {
  const p = entenderProduto(desc);
  return { descricao: desc, marca: p.marca, cluster: p.cluster, valorUnitario: vu,
           precoBase: precoPorBase(p, vu), unidadeBase: p.unidadeBase,
           tamanho: p.tamanho ? `${p.tamanho.valor}${p.tamanho.unidade}` : null,
           categoria: p.categoria, variante: p.variante };
};
const hist = (desc: string, vu: number, date: string): HistoricoItem => {
  const p = entenderProduto(desc);
  return { cluster: p.cluster!, marca: p.marca, valorUnitario: vu,
           precoBase: precoPorBase(p, vu), date, descricao: desc,
           tamanho: p.tamanho ? `${p.tamanho.valor}${p.tamanho.unidade}` : null };
};

console.log('--- o cenario que o Gastao descreveu ---');
const i1 = gerarInsights(
  [comparavel('LEITE JUSSARA INTEGRAL 1L', 4.17)],
  [hist('LEITE ITALAC INT 1L', 4.00, '2026-09-01')],
);
console.log('   ' + i1[0].texto);
ok('detectou que ficou mais caro', i1[0].tipo === 'mais_caro');
ok('a diferenca e de 17 centavos', i1[0].texto.includes('17 centavos'));
ok('menciona a troca de marca', i1[0].texto.includes('italac') && i1[0].texto.includes('jussara'));

console.log('\n--- ficou mais barato ---');
const i2 = gerarInsights(
  [comparavel('LEITE ITALAC INT 1L', 3.50)],
  [hist('LEITE JUSSARA INTEGRAL 1L', 4.17, '2026-09-01')],
);
console.log('   ' + i2[0].texto);
ok('detectou que ficou mais barato', i2[0].tipo === 'mais_barato');

console.log('\n--- embalagem menor parece barata mas nao e ---');
const i3 = gerarInsights(
  [comparavel('LEITE PIRACANJUBA INT 200ML', 1.20)],
  [hist('LEITE ITALAC INT 1L', 4.00, '2026-09-01')],
);
console.log('   ' + (i3[0]?.texto ?? '(nenhum)'));
ok('200ml a 1,20 e flagrado como MAIS CARO por litro', i3[0]?.tipo === 'mais_caro',
   'etiqueta 1,20 < 4,00, mas 6,00/L > 4,00/L');

console.log('\n--- primeira compra ---');
const i4 = gerarInsights([comparavel('REF SPRITE 350ML', 4.09)], []);
console.log('   ' + i4[0].texto);
ok('trata como primeira vez', i4[0].tipo === 'primeira_vez');

console.log('\n--- variacao minima nao vira alerta ---');
const i5 = gerarInsights(
  [comparavel('LEITE ITALAC INT 1L', 4.02)],
  [hist('LEITE ITALAC INT 1L', 4.00, '2026-09-01')],
);
ok('0,5% de diferenca e ignorado como ruido', i5.length === 0);

console.log('\n--- ordena pelo que mais variou ---');
const i6 = gerarInsights(
  [comparavel('LEITE ITALAC INT 1L', 4.40), comparavel('ARROZ TIO JOAO 5KG', 40.00)],
  [hist('LEITE ITALAC INT 1L', 4.00, '2026-09-01'), hist('ARROZ CAMIL 5KG', 25.00, '2026-09-01')],
);
console.log('   1o: ' + i6[0].texto);
ok('arroz (+60%) vem antes do leite (+10%)', i6[0].descricao.includes('ARROZ'));

console.log(`\n${falhas === 0 ? 'TODOS OS TESTES PASSARAM' : falhas + ' FALHAS'}`);
process.exit(falhas === 0 ? 0 : 1);

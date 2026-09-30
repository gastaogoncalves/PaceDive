import { entenderProduto, precoPorBase } from '../produto';

let falhas = 0;
const check = (desc: string, campo: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) { falhas++; console.log(`ERRO ${desc} .${campo}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`); }
  return ok;
};

console.log('--- leitura do nome ---');
for (const [desc, esperado] of [
  ['REF SPRITE 350ML',        { categoria: 'refrigerante', marca: 'sprite',  tamanho: 350, unidadeBase: 'L' }],
  ['LEITE ITALAC INT 1L',     { categoria: 'leite', marca: 'italac',   tamanho: 1,   unidadeBase: 'L' }],
  ['LEITE JUSSARA INTEGRAL 1L', { categoria: 'leite', marca: 'jussara', tamanho: 1, unidadeBase: 'L' }],
  ['ARROZ TIO JOAO 5KG',      { categoria: 'arroz', marca: 'tio joao', tamanho: 5,   unidadeBase: 'kg' }],
  ['ACH NESCAU 400G',         { categoria: 'achocolatado', marca: 'nescau', tamanho: 400, unidadeBase: 'kg' }],
  ['DET YPE 500ML',           { categoria: 'detergente', marca: 'ype', tamanho: 500, unidadeBase: 'L' }],
] as [string, Record<string, unknown>][]) {
  const p = entenderProduto(desc);
  const okC = check(desc, 'categoria', p.categoria, esperado.categoria);
  const okM = check(desc, 'marca', p.marca, esperado.marca);
  const okT = check(desc, 'tamanho', p.tamanho?.valor, esperado.tamanho);
  const okU = check(desc, 'unidadeBase', p.unidadeBase, esperado.unidadeBase);
  console.log(`${okC && okM && okT && okU ? 'OK  ' : 'ERRO'} ${desc.padEnd(30)} ${p.categoria}/${p.marca}/${p.cluster}`);
}

console.log('\n--- o caso que o Gastao pediu ---');
const a = entenderProduto('LEITE ITALAC INT 1L');
const b = entenderProduto('LEITE JUSSARA INTEGRAL 1L');
const mesmo = a.cluster === b.cluster;
if (!mesmo) falhas++;
console.log(`${mesmo ? 'OK  ' : 'ERRO'} italac e jussara caem no mesmo grupo: ${a.cluster} vs ${b.cluster}`);

const pa = precoPorBase(a, 4.0)!;
const pb = precoPorBase(b, 4.17)!;
const dif = pb - pa;
console.log(`     italac R$ ${pa.toFixed(2)}/L | jussara R$ ${pb.toFixed(2)}/L`);
console.log(`     -> "voce comprou leite ${Math.round(dif * 100)} centavos mais caro por litro"`);
if (Math.round(dif * 100) !== 17) { falhas++; console.log('ERRO diferenca deveria ser 17 centavos'); }

console.log('\n--- tamanhos diferentes viram comparaveis ---');
const g = entenderProduto('LEITE PIRACANJUBA INT 200ML');
const precoG = precoPorBase(g, 1.20)!;
console.log(`     200ml a R$ 1,20 = R$ ${precoG.toFixed(2)}/L (vs 1L a R$ 4,00)`);
const caro = precoG > pa;
if (!caro) falhas++;
console.log(`${caro ? 'OK  ' : 'ERRO'} a embalagem pequena sai mais cara por litro, como esperado`);

console.log('\n--- marcas nao devem separar o grupo ---');
// Coca e Pepsi são o mesmo produto (cola) de marcas diferentes; guaraná é
// outro sabor e fica em outro grupo (lista de compras do dono, 01/10/2026).
const clusters = ['REF COCA COLA 2L', 'REF PEPSI 2L'].map(d => entenderProduto(d).cluster);
const iguais = new Set(clusters).size === 1 && entenderProduto('REFRIG GUARANA 2L').cluster !== clusters[0];
if (!iguais) falhas++;
console.log(`${iguais ? 'OK  ' : 'ERRO'} coca e pepsi no mesmo grupo, guarana em outro: ${clusters[0]}`);

console.log('\n--- integral e desnatado NAO podem se misturar ---');
const int = entenderProduto('LEITE ITALAC INTEGRAL 1L').cluster;
const des = entenderProduto('LEITE ITALAC DESNATADO 1L').cluster;
const separados = int !== des;
if (!separados) falhas++;
console.log(`${separados ? 'OK  ' : 'ERRO'} ${int} != ${des}`);

console.log(`\n${falhas === 0 ? 'TODOS OS TESTES PASSARAM' : falhas + ' FALHAS'}`);
process.exit(falhas === 0 ? 0 : 1);

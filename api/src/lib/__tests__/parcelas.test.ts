import { gerarParcelas } from '../parcelas';

let falhas = 0;
const ok = (rot: string, cond: boolean, extra = '') => {
  if (!cond) falhas++;
  console.log(`${cond ? 'OK  ' : 'ERRO'} ${rot}${extra ? '  ' + extra : ''}`);
};

console.log('--- o capacete do Gastao: 4x 155,69 quinzenal desde 18/09 ---');
const capacete = gerarParcelas('Capacete', 4, 1, 'quinzenal', '2026-09-18');
for (const p of capacete) console.log(`   ${p.date}  ${p.desc}`);
ok('gera 4 parcelas', capacete.length === 4);
ok('a primeira e no dia falado', capacete[0].date === '2026-09-18');
ok('a segunda 15 dias depois', capacete[1].date === '2026-10-03', capacete[1].date);
ok('a quarta cai em novembro', capacete[3].date.startsWith('2026-11'), capacete[3].date);
ok('a descricao numera', capacete[1].desc === 'Capacete (2/4)', capacete[1].desc);

console.log('\n--- mensal preserva o dia ---');
const m = gerarParcelas('Notebook', 3, 1, 'mensal', '2026-01-15');
ok('15/01, 15/02, 15/03', m.map((p) => p.date).join(' ') === '2026-01-15 2026-02-15 2026-03-15', m.map(p=>p.date).join(' '));

console.log('\n--- dia 31 nao pula fevereiro ---');
const fim = gerarParcelas('Movel', 3, 1, 'mensal', '2026-01-31');
console.log('   ', fim.map((p) => p.date).join('  '));
ok('fevereiro vira o ultimo dia do mes', fim[1].date === '2026-02-28', fim[1].date);
ok('e marco volta pro 31', fim[2].date === '2026-03-31', fim[2].date);

console.log('\n--- comecar no meio: so o que falta ---');
const meio = gerarParcelas('Geladeira', 6, 3, 'mensal', '2026-09-10');
ok('gera 4 (da 3a a 6a)', meio.length === 4, String(meio.length));
ok('comeca na 3a', meio[0].desc === 'Geladeira (3/6)', meio[0].desc);
ok('termina na 6a', meio[3].desc === 'Geladeira (6/6)', meio[3].desc);

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHAS`);
process.exit(falhas ? 1 : 0);

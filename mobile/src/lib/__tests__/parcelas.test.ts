import { interpretar } from '../comandoVoz';

let falhas = 0;
const ok = (rot: string, cond: boolean, extra = '') => {
  if (!cond) falhas++;
  console.log(`${cond ? 'OK  ' : 'ERRO'} ${rot}${extra ? '  ' + extra : ''}`);
};

console.log('--- a frase EXATA que o Gastao falou ---');
const i = interpretar('primeira parcela de 4 de 155,69 no capacete');
console.log('  ', JSON.stringify(i));
ok('entendeu como gasto', i?.tipo === 'gasto');
if (i?.tipo === 'gasto') {
  ok('valor da parcela e 155,69', i.valor === 155.69, String(i.valor));
  ok('sao 4 parcelas', i.parcelas?.total === 4, String(i.parcelas?.total));
  ok('esta na primeira', i.parcelas?.atual === 1, String(i.parcelas?.atual));
  ok('descricao e o capacete', /capacete/i.test(i.desc), i.desc);
}

console.log('\n--- outras formas de dizer ---');
const casos: Array<[string, number, number, string]> = [
  ['parcela 2 de 6 de 80 na geladeira', 6, 2, 'mensal'],
  ['comprei em 3 vezes de 99,90 o tenis', 3, 1, 'mensal'],
  ['paguei 4x de 155,69 no capacete quinzenal', 4, 1, 'quinzenal'],
  ['gastei parcelado em 10 de 50 no notebook', 10, 1, 'mensal'],
];
for (const [frase, total, atual, periodo] of casos) {
  const r = interpretar(frase);
  const g = r?.tipo === 'gasto' ? r : null;
  ok(
    `"${frase.slice(0, 38)}…"`,
    g?.parcelas?.total === total && g?.parcelas?.atual === atual && g?.parcelas?.periodo === periodo,
    `-> ${g?.parcelas?.total}x de ${g?.valor} (${g?.parcelas?.periodo}) "${g?.desc}"`,
  );
}

console.log('\n--- gasto comum continua sem parcelas ---');
const simples = interpretar('gastei 40 no mercado');
ok('sem parcelamento', simples?.tipo === 'gasto' && !simples.parcelas, JSON.stringify(simples));
const doisGuardas = interpretar('gastei 67,98 em dois guarda-chuvas');
ok('quantidade nao vira parcela', doisGuardas?.tipo === 'gasto' && !doisGuardas.parcelas, JSON.stringify(doisGuardas));

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHAS`);
process.exit(falhas ? 1 : 0);

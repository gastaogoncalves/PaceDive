import { aliquotaIr, calcularRendimento, percentualDoCdi, serieCdi, type DiaCdi } from '../cdi';

let falhas = 0;
const ok = (rot: string, cond: boolean, extra = '') => {
  if (!cond) falhas++;
  console.log(`${cond ? 'OK  ' : 'ERRO'} ${rot}${extra ? '  ' + extra : ''}`);
};
const perto = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;

console.log('--- lendo a taxa do texto ---');
ok('130% do CDI', percentualDoCdi('130% do CDI') === 1.3);
ok('120% do CDI', percentualDoCdi('120% do CDI') === 1.2);
ok('100% CDI (sem "do")', percentualDoCdi('100% CDI') === 1);
ok('conta corrente sem taxa nao calcula', percentualDoCdi(null) === null);
ok('prefixado nao calcula', percentualDoCdi('12% ao ano') === null);
ok('CDI + 2% nao calcula', percentualDoCdi('CDI + 2%') === null, 'nao sei fazer essa conta ainda');

console.log('\n--- tabela regressiva do IR ---');
ok('90 dias -> 22,5%', aliquotaIr(90) === 0.225);
ok('180 dias -> 22,5% (limite)', aliquotaIr(180) === 0.225);
ok('181 dias -> 20%', aliquotaIr(181) === 0.2);
ok('400 dias -> 17,5%', aliquotaIr(400) === 0.175);
ok('800 dias -> 15%', aliquotaIr(800) === 0.15);

console.log('\n--- capitalizacao, com serie de teste ---');
// 252 dias uteis a 0,05% ao dia = 1,0005^252 = 13,43% no ano a 100% do CDI
const serieAno: DiaCdi[] = Array.from({ length: 252 }, (_, i) => ({
  data: `2025-01-${String((i % 28) + 1).padStart(2, '0')}`,
  taxa: 0.05,
}));
const cem = calcularRendimento(1000, 1, '2020-01-01', serieAno);
ok('100% do CDI em 252 dias uteis rende ~13,4%', perto(cem.bruto, 134.3, 1), `R$ ${cem.bruto.toFixed(2)}`);

const centoTrinta = calcularRendimento(1000, 1.3, '2020-01-01', serieAno);
ok('130% rende mais que 100%', centoTrinta.bruto > cem.bruto);
ok(
  '130% rende ~1,3x o dia a dia (nao exatamente 1,3x no total, por causa dos juros compostos)',
  centoTrinta.bruto > cem.bruto * 1.3 && centoTrinta.bruto < cem.bruto * 1.35,
  `${(centoTrinta.bruto / cem.bruto).toFixed(3)}x`,
);

console.log('\n--- IR sai do bruto, e o liquido fecha ---');
const r = calcularRendimento(10000, 1.3, '2020-01-01', serieAno);
ok('liquido = bruto - ir', perto(r.liquido, r.bruto - r.ir, 0.001));
ok('saldo = aplicado + liquido', perto(r.saldoLiquido, 10000 + r.liquido, 0.001));
ok('mais de 720 dias usa 15%', r.aliquotaIr === 0.15);

console.log('\n--- dias uteis sem taxa nao rendem ---');
const vazio = calcularRendimento(1000, 1.3, '2026-01-01', []);
ok('serie vazia rende zero', vazio.bruto === 0);
ok('nao inventa rendimento sem dado', vazio.liquido === 0);

async function comCdiReal() {
console.log('\n--- CDI DE VERDADE, do Banco Central ---');
try {
  const serie = await serieCdi('2026-09-01');
  ok('a serie chegou', serie.length > 0, `${serie.length} dias uteis desde 01/09`);
  ok('a taxa esta na faixa plausivel (0,01% a 0,2% ao dia)', serie.every((d) => d.taxa > 0.005 && d.taxa < 0.2));
  ok('fim de semana nao entra', !serie.some((d) => [0, 6].includes(new Date(d.data + 'T12:00:00').getDay())));
  ok('7 de setembro (feriado) nao entra', !serie.some((d) => d.data === '2026-09-07'));

  const real = calcularRendimento(10162.42, 1.3, '2026-09-01', serie);
  console.log(
    `   BV 130% do CDI, R$ 10.162,42 desde 01/09: ` +
      `bruto R$ ${real.bruto.toFixed(2)} | IR R$ ${real.ir.toFixed(2)} | liquido R$ ${real.liquido.toFixed(2)}`,
  );
  const aoDia = real.bruto / real.diasUteis;
  ok('rende algo, e pouco por dia (e um CDB, nao um milagre)', aoDia > 0 && aoDia < 10, `R$ ${aoDia.toFixed(2)}/dia util`);
} catch (e) {
  console.log(`AVISO  nao consegui falar com o Banco Central: ${e instanceof Error ? e.message : e}`);
  console.log('       (o calculo offline acima ja passou; a tela degrada sem o numero)');
}

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHAS`);
process.exit(falhas === 0 ? 0 : 1);
}

comCdiReal();

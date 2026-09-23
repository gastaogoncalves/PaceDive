import { paraNumero, paraCampo } from '../numero';

let falhas = 0;
const eq = (entrada: string, esperado: number) => {
  const obtido = paraNumero(entrada);
  const ok = Object.is(obtido, esperado) || Math.abs(obtido - esperado) < 1e-9;
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} "${entrada}".padEnd -> ${obtido}  (esperado ${esperado})`);
};

console.log('--- o bug que o Gastao encontrou ---');
eq('155.69', 155.69);   // teclado do Android so oferece ponto
eq('155,69', 155.69);
eq('3800', 3800);

console.log('\n--- milhar e decimal juntos ---');
eq('1.234,56', 1234.56);
eq('1,234.56', 1234.56);
eq('10.162,42', 10162.42);
eq('1.234.567,89', 1234567.89);

console.log('\n--- so ponto ---');
eq('1.500', 1500);      // convencao daqui: milhar
eq('1.234.567', 1234567);
eq('0.5', 0.5);
eq('12.5', 12.5);

console.log('\n--- sujeira ---');
eq('R$ 1.200,00', 1200);
eq('  4.500  ', 4500);
eq('', NaN);
eq('abc', NaN);

console.log('\n--- volta pro campo ---');
const v = paraCampo(155.69);
if (v !== '155,69') { falhas++; console.log(`ERRO paraCampo(155.69) -> "${v}"`); }
else console.log('OK   paraCampo(155.69) -> "155,69"');

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHAS`);
process.exit(falhas ? 1 : 0);

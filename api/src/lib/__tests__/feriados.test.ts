// Feriados: Páscoa, nacionais, regras da base e a mistura por local.

import { buscarCidades, dataDaRegra, feriadosDoLocal, feriadosNacionais, pascoa, type Dados } from '../feriados';
import { DADOS_DE_FERIADOS } from '../feriadosDados';

let falhas = 0;
function igual<T>(obtido: T, esperado: T, descricao: string) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${descricao}${ok ? '' : `  esperado=${JSON.stringify(esperado)} obtido=${JSON.stringify(obtido)}`}`);
}

console.log('--- Páscoa ---');
igual(pascoa(2024), '2024-03-31', '2024');
igual(pascoa(2025), '2025-04-20', '2025');
igual(pascoa(2026), '2026-04-05', '2026');
igual(pascoa(2027), '2027-03-28', '2027');
igual(pascoa(2038), '2038-04-25', '2038 (a mais tardia possível)');
igual(dataDaRegra('P+60', 2026), '2026-06-04', 'Corpus Christi 2026');
igual(dataDaRegra('P-47', 2026), '2026-02-17', 'terça de Carnaval 2026');
igual(dataDaRegra('0709', 2031), '2031-07-09', 'data fixa');

console.log('\n--- nacionais ---');
const n2026 = feriadosNacionais(2026).filter((f) => f.tipo === 'nacional').map((f) => f.date);
igual(
  n2026,
  ['2026-01-01', '2026-04-03', '2026-04-21', '2026-05-01', '2026-09-07', '2026-10-12', '2026-11-02', '2026-11-15', '2026-11-20', '2026-12-25'],
  '2026: os 10 da lei, iguais aos da base pública',
);
igual(feriadosNacionais(2023).some((f) => f.date === '2023-11-20'), false, 'Consciência Negra só é nacional desde 2024');

console.log('\n--- mistura por local ---');
const falsos: Dados = {
  nomes: ['Aniversário', 'Corpus Christi', 'Consciência Negra', 'Revolução'],
  estados: { SP: [['0709', 3]] },
  municipios: { '1': [['0125', 0], ['P+60', 1], ['1120', 2]], '2': [['0125', 0, 1]] },
  cidades: [[1, 'São Paulo', 'SP'], [2, 'São José', 'SC'], [3, 'Campinas', 'SP']],
};
const sp = feriadosDoLocal(falsos, { uf: 'SP', ibge: 1 }, '2026-01-01', '2026-12-31');
const tipo = (d: string) => sp.find((f) => f.date === d)?.tipo;
igual(tipo('2026-01-25'), 'municipal', 'aniversário da cidade');
igual(tipo('2026-07-09'), 'estadual', 'feriado do estado');
igual(tipo('2026-06-04'), 'municipal', 'Corpus Christi decretado pela cidade deixa de ser facultativo');
igual(tipo('2026-11-20'), 'nacional', 'repetido na lista da cidade continua nacional');
igual(sp.filter((f) => f.date === '2026-11-20').length, 1, 'um por dia');
igual(tipo('2026-02-17'), 'facultativo', 'Carnaval segue facultativo');
igual(
  feriadosDoLocal(falsos, null, '2026-01-01', '2026-12-31').some((f) => f.tipo !== 'nacional' && f.tipo !== 'facultativo'),
  false,
  'sem local: só os do país',
);
igual(feriadosDoLocal(falsos, { uf: 'SC', ibge: 2 }, '2026-01-25', '2026-01-25')[0]?.tipo, 'facultativo', 'ponto facultativo da cidade');
igual(
  feriadosDoLocal(falsos, { uf: 'SP', ibge: 1 }, '2026-12-20', '2027-01-30').map((f) => f.date),
  ['2026-12-25', '2027-01-01', '2027-01-25'],
  'atravessa a virada do ano',
);

console.log('\n--- busca de cidade ---');
igual(buscarCidades(falsos, 'sao').map((c) => c.nome), ['São José', 'São Paulo'], 'sem acento, em ordem');
igual(buscarCidades(falsos, 'paulo').map((c) => c.ibge), [1], 'acha pelo meio do nome');
igual(buscarCidades(falsos, 's'), [], 'uma letra só não busca');

console.log('\n--- base real ---');
igual(DADOS_DE_FERIADOS.cidades.length, 5570, 'todos os municípios');
const capital = feriadosDoLocal(DADOS_DE_FERIADOS, { uf: 'SP', ibge: 3550308 }, '2027-01-01', '2027-12-31');
igual(capital.find((f) => f.date === '2027-01-25')?.tipo, 'municipal', 'São Paulo: aniversário em 2027 (ano fora da base)');
igual(capital.find((f) => f.date === '2027-07-09')?.tipo, 'estadual', 'São Paulo: 9 de julho');
igual(capital.find((f) => f.date === '2027-05-27')?.tipo, 'municipal', 'São Paulo: Corpus Christi 2027 pela regra da Páscoa');
igual(buscarCidades(DADOS_DE_FERIADOS, 'campinas')[0]?.uf, 'SP', 'Campinas vem primeiro');

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

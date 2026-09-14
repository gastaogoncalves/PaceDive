import { interpretar, descrever } from '../comandoVoz';

// Frases no jeito que sai do ditado do celular: minúsculas, sem pontuação,
// às vezes sem acento.
const CASOS: [string, string][] = [
  ['adicionar tarefa revisar base do farol', 'tarefa'],
  ['nova tarefa pagar boleto amanha', 'tarefa'],
  ['lembrar de comprar pao', 'tarefa'],
  ['preciso entregar o trabalho da faculdade sexta', 'tarefa'],
  ['tenho que treinar academia hoje', 'tarefa'],
  ['tarefa revisar dq do nielsen semana que vem', 'tarefa'],
  ['gastei 50 no mercado', 'gasto'],
  ['gastei 50 reais no mercado', 'gasto'],
  ['paguei 120 de internet fixo', 'gasto'],
  ['comprei 35,90 de uber', 'gasto'],
  ['gastei 1.200,50 com notebook', 'gasto'],
  ['adicionar gasto de 99 na academia', 'gasto'],
  ['recebi 3800 de salario', 'entrada'],
  ['entrada de 500 reais freela', 'entrada'],
  ['anotar ideia do farol sellout', 'nota'],
  ['nota resumo de arvores b', 'nota'],
  ['agendar reuniao semanal amanha as 14h', 'evento'],
  ['marcar consulta dia 20', 'evento'],
  ['reuniao com o time sexta as 9 horas', 'evento'],
  ['bom dia tudo bem', 'null'],
  ['gastei no mercado', 'null'],
  ['', 'null'],
];

let ok = 0;
const falhas: string[] = [];
for (const [frase, esperado] of CASOS) {
  const r = interpretar(frase);
  const tipo = r?.tipo ?? 'null';
  const acertou = tipo === esperado;
  acertou ? ok++ : falhas.push(`  "${frase}" -> esperado=${esperado} obtido=${tipo}`);
  console.log(
    `${acertou ? 'OK  ' : 'ERRO'} ${(frase || '(vazio)').slice(0, 42).padEnd(44)} ${r ? descrever(r) : '(nao entendi)'}`,
  );
}

console.log('\n--- extração detalhada ---');
for (const f of [
  'nova tarefa pagar boleto amanha',
  'paguei 120 de internet fixo',
  'gastei 1.200,50 com notebook',
  'agendar reuniao semanal amanha as 14h',
]) {
  console.log(`  "${f}"\n   -> ${JSON.stringify(interpretar(f))}`);
}

console.log(`\nacertos ${ok}/${CASOS.length} (${((ok / CASOS.length) * 100).toFixed(0)}%)`);
if (falhas.length) { console.log('\nFALHAS:'); falhas.forEach((f) => console.log(f)); }
process.exit(falhas.length === 0 ? 0 : 1);

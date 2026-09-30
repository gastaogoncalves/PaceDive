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

// --- quantidade e plural (feedback: "Dois guarda-chuvas por" era literal) ---
console.log('\n--- descrição com quantidade ---');
const QTD: [string, string][] = [
  ['comprei dois guarda-chuvas por 67,98', '2x Guarda-chuva'],
  ['gastei 30 em 3 cervejas', '3x Cerveja'],
  ['comprei 12 ovos por 15', '12x Ovo'],
  ['paguei 45 em duas camisas', '2x Camisa'],
  ['gastei 50 no mercado', 'Mercado'],
  ['comprei um livro por 40', 'Livro'],
];
let qok = 0;
for (const [frase, esperado] of QTD) {
  const r = interpretar(frase);
  const got = r && r.tipo === 'gasto' ? r.desc : '(nao entendi)';
  const ok2 = got === esperado;
  ok2 ? qok++ : null;
  console.log(`${ok2 ? 'OK  ' : 'ERRO'} ${frase.padEnd(40)} -> "${got}"${ok2 ? '' : ` (esperado "${esperado}")`}`);
}
console.log(`quantidade: ${qok}/${QTD.length}`);

// --- frases reais que falharam, e a forma como foram ditas ---
//
// A primeira é a do Gastão, literal: "gasto fixo de" não casava com gatilho
// nenhum, porque o padrão só aceitava "gasto de" colado. As outras cobrem a
// devolução de acento e maiúscula — a limpeza tirava os dois da frase inteira,
// e "Giovana" aparecia na tela como "giovana".
console.log('\n--- frases reais ---');
const REAIS: [string, { desc: string; valor: number; fixo: boolean }][] = [
  ['gasto fixo de r$ 90 para o wellhub da Giovana', { desc: 'Wellhub da Giovana', valor: 90, fixo: true }],
  ['gasto mensal de 55 do spotify', { desc: 'Spotify', valor: 55, fixo: true }],
  ['despesa de 30 na farmácia', { desc: 'Farmácia', valor: 30, fixo: false }],
  ['gastei 12 no pão', { desc: 'Pão', valor: 12, fixo: false }],
];
let rok = 0;
for (const [frase, esperado] of REAIS) {
  const r = interpretar(frase);
  const bate =
    !!r &&
    r.tipo === 'gasto' &&
    r.desc === esperado.desc &&
    r.valor === esperado.valor &&
    r.fixo === esperado.fixo;
  if (bate) rok++;
  console.log(`${bate ? 'OK  ' : 'ERRO'} ${frase.padEnd(46)} -> ${JSON.stringify(r)}`);
}
console.log(`frases reais: ${rok}/${REAIS.length}`);

// --- fala livre: o contexto vem ANTES do verbo ---
//
// As cinco primeiras são frases reais que voltavam "não entendi": os gatilhos
// só valiam no começo da frase, e fala de verdade põe contexto antes ("hoje
// eu gastei", "minha avó me deu"). O resto antecipa o mesmo padrão.
console.log('\n--- fala livre ---');
const hoje = new Date();
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const HOJE = iso(hoje);
const ONTEM = iso(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1));
const AMANHA = iso(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1));
const [, MES_ONTEM, DIA_ONTEM] = ONTEM.split('-');
const NOME_MES_ONTEM = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro',
  'outubro', 'novembro', 'dezembro'][Number(MES_ONTEM) - 1];

type Esperado = { tipo: 'gasto' | 'entrada'; desc: string; valor: number; fixo?: boolean; date?: string | null };
const LIVRE: [string, Esperado][] = [
  ['hoje eu gastei r$ 8 comprando pão no supermercado', { tipo: 'gasto', desc: 'Pão no supermercado', valor: 8, date: HOJE }],
  // Intenção futura não lança (decisão do dono na bateria de 01/10/2026).
  ['Amanhã vou gastar r$ 15 em passagem', null as unknown as Esperado],
  ['tem um gasto fixo de r$ 40 todo mês para comprar leite para o meu filho', { tipo: 'gasto', desc: 'Leite para o meu filho', valor: 40, fixo: true }],
  ['Minha avó me deu r$ 40', { tipo: 'entrada', desc: 'Minha avó', valor: 40 }],
  ['meu sapato quebrou ficou em r$ 30 o conserto', { tipo: 'gasto', desc: 'Conserto de sapato', valor: 30 }],
  ['ontem paguei 50 reais de luz', { tipo: 'gasto', desc: 'Luz', valor: 50, date: ONTEM }],
  ['o almoço saiu 35 reais', { tipo: 'gasto', desc: 'Almoço', valor: 35 }],
  ['a conta de luz veio 180 reais', { tipo: 'gasto', desc: 'Conta de luz', valor: 180 }],
  ['meu pai me mandou 100 reais', { tipo: 'entrada', desc: 'Meu pai', valor: 100 }],
  ['vendi minha bicicleta por 500', { tipo: 'entrada', desc: 'Bicicleta', valor: 500 }],
  ['recebi um reembolso de 60 do trabalho', { tipo: 'entrada', desc: 'Reembolso do trabalho', valor: 60 }],
  ['gastei 12 reais de gasolina hoje', { tipo: 'gasto', desc: 'Gasolina', valor: 12, date: HOJE }],
  ['o corte de cabelo custou 45', { tipo: 'gasto', desc: 'Corte de cabelo', valor: 45 }],
  ['a academia é 120 por mês', { tipo: 'gasto', desc: 'Academia', valor: 120, fixo: true }],
  ['coloquei 50 de gasolina', { tipo: 'gasto', desc: 'Gasolina', valor: 50 }],
  ['deu 23 o lanche', { tipo: 'gasto', desc: 'Lanche', valor: 23 }],
  // Gasto retroativo: a data sai antes do valor (o "25" de "dia 25/09" virava
  // o valor) e olha pra trás — o dia dito é o mais recente, não o próximo.
  [`gasto de 4,19 em cerveja para a minha sogra no dia ${DIA_ONTEM}/${MES_ONTEM}`, { tipo: 'gasto', desc: 'Cerveja para a minha sogra', valor: 4.19, date: ONTEM }],
  [`gastei 30 no mercado dia ${DIA_ONTEM}`, { tipo: 'gasto', desc: 'Mercado', valor: 30, date: ONTEM }],
  [`paguei 20 de uber em ${DIA_ONTEM} de ${NOME_MES_ONTEM}`, { tipo: 'gasto', desc: 'Uber', valor: 20, date: ONTEM }],
  [`o almoço saiu 35 reais dia ${DIA_ONTEM}/${MES_ONTEM}`, { tipo: 'gasto', desc: 'Almoço', valor: 35, date: ONTEM }],
  [`recebi 100 de pix dia ${DIA_ONTEM}`, { tipo: 'entrada', desc: 'Pix', valor: 100, date: ONTEM }],
];
let lok = 0;
for (const [frase, e] of LIVRE) {
  const r = interpretar(frase);
  const bate = e === null ? r === null :
    !!r &&
    r.tipo === e.tipo &&
    'desc' in r && r.desc === e.desc &&
    'valor' in r && r.valor === e.valor &&
    (e.fixo === undefined || ('fixo' in r && r.fixo === e.fixo)) &&
    (e.date === undefined || ('date' in r && r.date === e.date));
  if (bate) lok++;
  console.log(`${bate ? 'OK  ' : 'ERRO'} ${frase.padEnd(58)} -> ${JSON.stringify(r)}`);
}
console.log(`fala livre: ${lok}/${LIVRE.length}`);

// Frases com NÚMERO que não são dinheiro. A leitura livre exige sinal de
// dinheiro justamente pra estas continuarem sendo o que são.
console.log('\n--- número que não é dinheiro ---');
const NAO_DINHEIRO: [string, string | null][] = [
  ['reunião amanhã às 14', 'evento'],
  ['treino de perna 3 séries', null],
  ['tenho 3 provas semana que vem', null],
  ['nova tarefa comprar 2 pacotes de arroz', 'tarefa'],
];
let nok = 0;
for (const [frase, tipo] of NAO_DINHEIRO) {
  const r = interpretar(frase);
  const bate = (r?.tipo ?? null) === tipo;
  if (bate) nok++;
  console.log(`${bate ? 'OK  ' : 'ERRO'} ${frase.padEnd(40)} -> ${r ? r.tipo : 'nada'} (esperado ${tipo ?? 'nada'})`);
}
console.log(`não-dinheiro: ${nok}/${NAO_DINHEIRO.length}`);

// Investimento (o dono digitou "investimento de 1414,38 reais em CDB 130%" e
// o app entendeu GASTO de R$ 130) e números grandes que eram lidos pela metade.
const INVEST: [string, { valor: number; produto?: string; taxa?: string | null; instituicao?: string | null } | { gasto: number }][] = [
  ['investimento de 1414,38 reais em CDB 130%', { valor: 1414.38, produto: 'CDB', taxa: '130% do CDI', instituicao: null }],
  ['apliquei 500 no tesouro selic', { valor: 500, produto: 'Tesouro Selic', taxa: null }],
  ['investi 2 mil na caixinha do nubank', { valor: 2000, produto: 'Caixinha', instituicao: 'Nubank' }],
  ['investimento de 1.000 em LCI 95% do CDI no inter', { valor: 1000, produto: 'LCI', taxa: '95% do CDI', instituicao: 'Inter' }],
  ['gastei 1414,38 no notebook', { gasto: 1414.38 }],
  ['gastei 1.000 no aluguel', { gasto: 1000 }],
];
let iok = 0;
for (const [frase, esperado] of INVEST) {
  const r = interpretar(frase);
  let bate: boolean;
  if ('gasto' in esperado) bate = r?.tipo === 'gasto' && Math.abs(r.valor - esperado.gasto) < 0.001;
  else
    bate =
      r?.tipo === 'investimento' &&
      Math.abs(r.valor - esperado.valor) < 0.001 &&
      (esperado.produto === undefined || r.produto === esperado.produto) &&
      (esperado.taxa === undefined || r.taxa === esperado.taxa) &&
      (esperado.instituicao === undefined || r.instituicao === esperado.instituicao);
  if (bate) iok++;
  console.log(`${bate ? 'OK  ' : 'ERRO'} ${frase.padEnd(50)} -> ${JSON.stringify(r)}`);
}
console.log(`investimento/valores: ${iok}/${INVEST.length}`);

process.exit(
  iok === INVEST.length && falhas.length === 0 && qok === QTD.length && rok === REAIS.length && lok === LIVRE.length && nok === NAO_DINHEIRO.length
    ? 0
    : 1,
);

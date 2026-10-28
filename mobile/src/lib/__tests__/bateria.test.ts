// Bateria do dono (01/10/2026): ~400 frases de voz/texto e de treino, com o
// que cada uma deve virar. Onde a bateria pedia uma DECISÃO, a decisão tomada
// está escrita junto (e no CLAUDE.md).
//
// Cada caso compara só os campos informados. `null` = não deve fazer nada.

import { interpretar, type Intencao } from '../comandoVoz';
import { interpretarExercicio, type ExercicioFalado } from '../comandoTreino';

let falhas = 0;
let total = 0;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoje = new Date();
const dia = (delta: number) => iso(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + delta));
const HOJE = dia(0);
const ONTEM = dia(-1);
const ANTEONTEM = dia(-2);
const AMANHA = dia(1);
/** O dia da semana (0 = domingo) mais recente ANTES de hoje. */
const ultimo = (ds: number) => dia(-(((hoje.getDay() - ds + 7) % 7) || 7));
/** O próximo dia da semana (depois de hoje). */
const proximo = (ds: number) => dia(((ds - hoje.getDay() + 7) % 7) || 7);
/** "dia N" olhando pra trás (lançamento). */
const diaPassado = (n: number) =>
  iso(n > hoje.getDate() ? new Date(hoje.getFullYear(), hoje.getMonth() - 1, n) : new Date(hoje.getFullYear(), hoje.getMonth(), n));
/** "dia N" olhando pra frente (tarefa/compromisso). */
const diaFuturo = (n: number) =>
  iso(n < hoje.getDate() ? new Date(hoje.getFullYear(), hoje.getMonth() + 1, n) : new Date(hoje.getFullYear(), hoje.getMonth(), n));
/** dd/mm do ano atual (ou passado, se ainda não chegou) — lançamento. */
const ddmmPassado = (d: number, m: number) => {
  const este = new Date(hoje.getFullYear(), m - 1, d);
  return iso(iso(este) > HOJE ? new Date(hoje.getFullYear() - 1, m - 1, d) : este);
};
const ddmmFuturo = (d: number, m: number) => {
  const este = new Date(hoje.getFullYear(), m - 1, d);
  return iso(iso(este) < HOJE ? new Date(hoje.getFullYear() + 1, m - 1, d) : este);
};

type Parcial = Partial<Record<string, unknown>> & { parcelas?: Partial<NonNullable<Extract<Intencao, { tipo: 'gasto' }>['parcelas']>> };

function confere(secao: string, frase: string, obtido: object | null, esperado: Parcial | null) {
  total++;
  let ok: boolean;
  if (esperado === null) ok = obtido === null;
  else if (obtido === null) ok = false;
  else {
    ok = Object.entries(esperado).every(([k, v]) => {
      const o = (obtido as Record<string, unknown>)[k];
      if (v && typeof v === 'object') {
        return !!o && Object.entries(v).every(([k2, v2]) => (o as Record<string, unknown>)[k2] === v2);
      }
      return o === v;
    });
  }
  if (!ok) {
    falhas++;
    console.log(`ERRO [${secao}] "${frase}"\n     esperado=${JSON.stringify(esperado)}\n     obtido  =${JSON.stringify(obtido)}`);
  }
}

const voz = (secao: string, casos: [string, Parcial | null][]) => {
  for (const [f, e] of casos) confere(secao, f, interpretar(f), e);
};
const treino = (secao: string, casos: [string, Partial<ExercicioFalado> | null][]) => {
  for (const [f, e] of casos) confere(secao, f, interpretarExercicio(f), e);
};

const G = (valor: number, desc?: string, extra: Parcial = {}): Parcial => ({ tipo: 'gasto', valor, ...(desc ? { desc } : {}), ...extra });
const E = (valor: number, desc?: string, extra: Parcial = {}): Parcial => ({ tipo: 'entrada', valor, ...(desc ? { desc } : {}), ...extra });
const P = (total: number, valor: number, extra: Parcial = {}): Parcial => ({ tipo: 'gasto', valor, ...extra, parcelas: { total, ...(extra.parcelas ?? {}) } });
const I = (valor: number, produto: string, extra: Parcial = {}): Parcial => ({ tipo: 'investimento', valor, produto, ...extra });
const T = (titulo: string, extra: Parcial = {}): Parcial => ({ tipo: 'tarefa', titulo, ...extra });
const C = (titulo: string, date: string, time: string | null): Parcial => ({ tipo: 'evento', titulo, date, time });
const N = (titulo: string): Parcial => ({ tipo: 'nota', titulo });
const R = (alvo: string | null, busca: string, valor: number | null): Parcial => ({ tipo: 'remover', alvo, busca, valor });

// ============================================================ 1. GASTOS
voz('G básicos', [
  ['gastei 50 no mercado', G(50, 'Mercado')],
  ['paguei 37,90 no mercado', G(37.9, 'Mercado')],
  ['comprei um tênis por 299', G(299, 'Tênis')],
  ['gasto de 85 com almoço', G(85, 'Almoço')],
  ['nova despesa de 120 no posto', G(120, 'Posto')],
  ['tive uma despesa de 49,90 na farmácia', G(49.9, 'Farmácia')],
  ['paguei 1.200,50 no supermercado', G(1200.5, 'Supermercado')],
  ['gastei 2 mil no computador', G(2000, 'Computador')],
  ['paguei R$ 89,90 no iFood', G(89.9, 'iFood')],
  ['gastei 50 conto no bar', G(50, 'Bar')],
]);
voz('G ordem', [
  ['no mercado gastei 80', G(80, 'Mercado')],
  ['no mercado eu paguei 80', G(80, 'Mercado')],
  ['hoje no mercado foram 80 reais', G(80, 'Mercado')],
  ['foram 80 reais no mercado', G(80, 'Mercado')],
  ['o mercado ficou em 80', G(80, 'Mercado')],
  ['deu 80 reais no mercado', G(80, 'Mercado')],
  ['saiu 80 no mercado', G(80, 'Mercado')],
  ['a compra no mercado deu 80', G(80, 'Mercado')],
]);
voz('G valores', [
  ['gastei mil e duzentos no mercado', G(1200, 'Mercado')],
  ['paguei mil reais no aluguel', G(1000, 'Aluguel')],
  ['gastei dois mil e quinhentos no celular', G(2500, 'Celular')],
  ['paguei 1k no celular', G(1000, 'Celular')],
  ['gastei 1,5 mil no celular', G(1500, 'Celular')],
  ['R$1.299,90 no celular', G(1299.9, 'Celular')],
  ['gastei 1.299,90 no celular', G(1299.9, 'Celular')],
  // Decisão: ponto com 2 casas é decimal (teclado em inglês).
  ['paguei 1299.90 no celular', G(1299.9, 'Celular')],
  ['gastei cinquenta reais no lanche', G(50, 'Lanche')],
  ['paguei vinte e cinco conto no ônibus', G(25, 'Ônibus')],
]);

// ============================================================ 2. QUANTIDADE
voz('Q', [
  ['comprei 2 guarda-chuvas por 67,98', G(67.98, '2x Guarda-chuva')],
  ['comprei 3 camisetas por 150', G(150, '3x Camiseta')],
  ['comprei dois chocolates por 15 reais', G(15, '2x Chocolate')],
  ['comprei quatro latas de energético por 32', G(32, '4x Energético')],
  ['comprei 10 pães por 12', G(12, '10x Pão')],
  ['peguei 2 pizzas por 90', G(90, '2x Pizza')],
  // Decisão: uma unidade não ganha "1x" (é o normal).
  ['comprei uma camisa por 79,90', G(79.9, 'Camisa')],
  ['levei 3 produtos por 100 reais', G(100, '3x Produto')],
  // Decisão: "<quantidade> <coisa> por <valor>" é compra, mesmo sem verbo.
  ['2 guarda-chuvas por 67,98', G(67.98, '2x Guarda-chuva')],
  ['comprei dois tênis por 300', G(300, '2x Tênis')],
  ['comprei dois tênis e paguei 300 reais', G(300, '2x Tênis')],
  ['peguei três camisetas e deu 150', G(150, '3x Camiseta')],
  ['foram duas pizzas por 90 reais', G(90, '2x Pizza')],
  ['comprei 2 e deu 50 reais', G(50)],
  ['comprei dois produtos no valor de 80 reais', G(80, '2x Produto')],
]);

// ============================================================ 3. PARCELAMENTO
voz('P', [
  ['comprei um celular em 10 vezes de 200', P(10, 200, { desc: 'Celular' })],
  ['comprei um celular parcelado em 10x de 200', P(10, 200, { desc: 'Celular' })],
  ['comprei um celular em 10x por 200', P(10, 200, { desc: 'Celular' })],
  ['comprei um celular em 10 vezes por 200', P(10, 200, { desc: 'Celular' })],
  ['primeira parcela de 4 de 155,69 no capacete', P(4, 155.69, { desc: 'Capacete', parcelas: { atual: 1 } })],
  ['parcela 2 de 6 de 100 no tênis', P(6, 100, { desc: 'Tênis', parcelas: { atual: 2 } })],
  ['comprei parcelado em 12 de 89,90', P(12, 89.9)],
  ['comprei 4x de 120 no tênis', P(4, 120, { desc: 'Tênis' })],
  ['comprei tênis 4x de 120', P(4, 120, { desc: 'Tênis' })],
  ['paguei 4 parcelas de 120 no tênis', P(4, 120, { desc: 'Tênis' })],
  ['4 parcelas de 120 no tênis', P(4, 120, { desc: 'Tênis' })],
  ['dividi em 3 vezes de 50', P(3, 50)],
  ['ficou 3x de 50', P(3, 50)],
  ['ficou em três vezes de cinquenta reais', P(3, 50)],
  ['10x sem juros de 100', P(10, 100)],
  ['comprei em 10 vezes sem juros por 100', P(10, 100)],
  ['comprei em 4 parcelas semanais de 50', P(4, 50, { parcelas: { periodo: 'semanal' } })],
  ['comprei em 4 parcelas quinzenais de 50', P(4, 50, { parcelas: { periodo: 'quinzenal' } })],
  ['4 parcelas mensais de 100', P(4, 100, { parcelas: { periodo: 'mensal' } })],
  ['parcelado em 6 vezes, uma por mês, de 200', P(6, 200, { parcelas: { periodo: 'mensal' } })],
  ['3x de 150 por mês no celular', P(3, 150, { desc: 'Celular', parcelas: { periodo: 'mensal' } })],
  ['6 parcelas semanais de 50 no curso', P(6, 50, { desc: 'Curso', parcelas: { periodo: 'semanal' } })],
  // prioridade do dono
  ['4x de 120 no tênis', P(4, 120, { desc: 'Tênis' })],
  ['4 vezes de 120 no tênis', P(4, 120, { desc: 'Tênis' })],
  ['4x 120 no tênis', P(4, 120, { desc: 'Tênis' })],
  ['4x de R$ 120 no tênis', P(4, 120, { desc: 'Tênis' })],
  ['4 parcelas mensais de 120 no tênis', P(4, 120, { desc: 'Tênis' })],
]);

// ============================================================ 4. DATAS DE GASTO
voz('D', [
  ['gastei 50 ontem no mercado', G(50, 'Mercado', { date: ONTEM })],
  ['ontem gastei 50 no mercado', G(50, 'Mercado', { date: ONTEM })],
  ['na sexta gastei 80 no mercado', G(80, 'Mercado', { date: ultimo(5) })],
  ['gastei 80 no mercado sexta', G(80, 'Mercado', { date: ultimo(5) })],
  ['paguei 100 dia 25 no mercado', G(100, 'Mercado', { date: diaPassado(25) })],
  ['gastei 100 em 25/09 no mercado', G(100, 'Mercado', { date: ddmmPassado(25, 9) })],
  ['gastei 100 no dia 25 de setembro', G(100, undefined, { date: ddmmPassado(25, 9) })],
  ['comprei no mercado dia 25 por 100', G(100, 'Mercado', { date: diaPassado(25) })],
  ['paguei R$ 100 anteontem no mercado', G(100, 'Mercado', { date: ANTEONTEM })],
  // Decisão: "essa semana" não diz o dia — fica hoje, e sai do nome.
  ['gastei 100 essa semana no mercado', G(100, 'Mercado', { date: null })],
  ['gastei 100 domingo passado', G(100, undefined, { date: ultimo(0) })],
  ['paguei 100 na última sexta', G(100, undefined, { date: ultimo(5) })],
  ['ontem fui no mercado e gastei 123,90', G(123.9, 'Mercado', { date: ONTEM })],
  ['na sexta eu comprei um tênis por 299', G(299, 'Tênis', { date: ultimo(5) })],
  ['dia 25 paguei 80 no posto', G(80, 'Posto', { date: diaPassado(25) })],
  ['25/09 gastei 45,90 no iFood', G(45.9, 'iFood', { date: ddmmPassado(25, 9) })],
  // Decisão: "semana passada" = 7 dias atrás.
  ['na semana passada paguei 120 na farmácia', G(120, 'Farmácia', { date: dia(-7) })],
  ['domingo passado gastei 70 no restaurante', G(70, 'Restaurante', { date: ultimo(0) })],
]);

// ============================================================ 5. GASTO FIXO
voz('F', [
  ['gasto fixo de 55 do Spotify', G(55, 'Spotify', { fixo: true })],
  ['tenho uma despesa fixa de 100 com internet', G(100, 'Internet', { fixo: true })],
  ['minha internet custa 100 todo mês', G(100, 'Internet', { fixo: true })],
  ['pago 100 de internet mensalmente', G(100, 'Internet', { fixo: true })],
  ['todo mês gasto 100 com internet', G(100, 'Internet', { fixo: true })],
  ['assinatura de 55 do Spotify', G(55, 'Spotify', { fixo: true })],
  ['tenho uma assinatura de 55 do Spotify', G(55, 'Spotify', { fixo: true })],
  ['Spotify 55 todo mês', G(55, 'Spotify', { fixo: true })],
  ['pago Netflix todo mês 44,90', G(44.9, 'Netflix', { fixo: true })],
  ['novo gasto fixo de 1.200 de aluguel', G(1200, 'Aluguel', { fixo: true })],
  ['meu aluguel é 1200 por mês', G(1200, 'Aluguel', { fixo: true })],
  ['todo mês sai 1200 de aluguel', G(1200, 'Aluguel', { fixo: true })],
  // Decisão: "assinatura"/"assinei" = recorrente; "hoje" ou nada = uma vez.
  ['gastei 55 no Spotify hoje', G(55, 'Spotify', { fixo: false })],
  ['gastei 55 no Spotify todo mês', G(55, 'Spotify', { fixo: true })],
  ['paguei 55 de Spotify', G(55, 'Spotify', { fixo: false })],
  ['paguei a assinatura do Spotify', null], // sem valor
  ['assinei o Spotify por 55', G(55, 'Spotify', { fixo: true })],
]);

// ============================================================ 6. ENTRADAS
voz('E', [
  ['recebi 3900 de salário', E(3900, 'Salário')],
  ['ganhei 500', E(500, 'Entrada')],
  ['caiu 250 na minha conta', E(250, 'Entrada')],
  ['entrada de 300', E(300, 'Entrada')],
  ['nova entrada de 500', E(500, 'Entrada')],
  ['recebi 2 mil de salário', E(2000, 'Salário')],
  ['ganhei 50 reais', E(50, 'Entrada')],
  ['caiu R$ 1.500', E(1500, 'Entrada')],
  ['minha avó me deu 40', E(40, 'Minha avó')],
  ['meu pai me deu 100 reais', E(100, 'Meu pai')],
  ['me pagaram 250', E(250, 'Entrada')],
  ['me transferiram 300', E(300, 'Entrada')],
  ['me transferiu 500 reais', E(500, 'Entrada')],
  ['vendi meu videogame por 1500', E(1500, 'Videogame')],
  ['vendi uma cadeira por 200', E(200, 'Cadeira')],
  ['rendeu 80 reais', E(80, 'Rendimento')],
  ['entrou 500 na conta', E(500, 'Entrada')],
  ['recebi um reembolso de 120', E(120, 'Reembolso')],
  ['hoje minha empresa depositou meu salário de 3900', E(3900, 'Salário', { date: HOJE })],
  ['minha mãe me transferiu 200 para ajudar', E(200, 'Minha mãe')],
  ['vendi meu monitor ontem por 700 reais', E(700, 'Monitor', { date: ONTEM })],
  ['recebi 150 de reembolso da farmácia', E(150, 'Reembolso da farmácia')],
  ['o dinheiro da venda entrou, foram 850 reais', E(850, 'Venda')],
  ['caiu meu salário hoje, 3900', E(3900, 'Salário', { date: HOJE })],
]);

// ============================================================ 7. INVESTIMENTOS
voz('I produtos', [
  ['investi 500 no Tesouro Selic', I(500, 'Tesouro Selic')],
  ['apliquei 1000 em CDB', I(1000, 'CDB')],
  ['investimento de 2000 em LCI', I(2000, 'LCI')],
  ['coloquei 500 na LCA', I(500, 'LCA')],
  ['investi 300 em FII', I(300, 'FII')],
  ['apliquei 1000 em ações', I(1000, 'Ações')],
  ['investi 500 em poupança', I(500, 'Poupança')],
  ['coloquei 300 na caixinha', I(300, 'Caixinha')],
  ['investi 2000 em debênture', I(2000, 'Debênture')],
  ['apliquei 500 em fundo', I(500, 'Fundo')],
  ['investi 1000 em CRI', I(1000, 'CRI')],
  ['investi 1000 em CRA', I(1000, 'CRA')],
]);
voz('I bancos', [
  ['investi 500 no CDB do Nubank', I(500, 'CDB', { instituicao: 'Nubank' })],
  ['apliquei 1000 no Itaú', I(1000, 'Investimento', { instituicao: 'Itaú' })],
  ['investi 2000 no CDB do Inter', I(2000, 'CDB', { instituicao: 'Inter' })],
  ['coloquei 500 na XP', I(500, 'Investimento', { instituicao: 'XP' })],
  ['investi 1000 pelo BTG', I(1000, 'Investimento', { instituicao: 'BTG Pactual' })],
  ['apliquei 500 no Santander', I(500, 'Investimento', { instituicao: 'Santander' })],
  ['investi 300 pelo Mercado Pago', I(300, 'Investimento', { instituicao: 'Mercado Pago' })],
  ['coloquei 500 no PicPay', I(500, 'Investimento', { instituicao: 'PicPay' })],
]);
voz('I completo', [
  ['investi 2 mil em LCI 95% do CDI no Inter', I(2000, 'LCI', { instituicao: 'Inter', taxa: '95% do CDI' })],
  ['apliquei 500 no Tesouro Selic pelo Nubank', I(500, 'Tesouro Selic', { instituicao: 'Nubank' })],
  ['investi 1000 em CDB 130% do CDI no Inter', I(1000, 'CDB', { instituicao: 'Inter', taxa: '130% do CDI' })],
  ['coloquei 2000 em CDB 110% no Itaú', I(2000, 'CDB', { instituicao: 'Itaú', taxa: '110% do CDI' })],
  ['apliquei 500 em LCI 100% do CDI pela XP', I(500, 'LCI', { instituicao: 'XP', taxa: '100% do CDI' })],
  ['investi 10 mil em Tesouro IPCA+ pelo BTG', I(10000, 'Tesouro IPCA+', { instituicao: 'BTG Pactual' })],
  ['investimento de 1414,38 reais em CDB 130%', I(1414.38, 'CDB', { taxa: '130% do CDI' })],
]);
voz('I variações', [
  ['fiz um investimento de 1000 em CDB', I(1000, 'CDB')],
  // Vontade ("quero") e investimento futuro ("vou investir") não lançam.
  ['quero investir 1000 em CDB', null],
  ['aplica 500 no CDB', I(500, 'CDB')],
  ['aplicar 2 mil na poupança', I(2000, 'Poupança')],
  ['vou investir 500 no Tesouro Selic', null],
  ['coloquei 500 no CDB', I(500, 'CDB')],
  // Decisão: sem produto nem banco não dá pra saber onde — não lança.
  ['transferi 1000 para meu investimento', null],
]);

// ============================================================ 8. TAREFAS
voz('T', [
  ['adicionar tarefa pagar boleto', T('Pagar boleto', { categoria: 'pessoal' })],
  ['tarefa pagar boleto', T('Pagar boleto')],
  ['adicionar pagar boleto', T('Pagar boleto')],
  ['lembrar de pagar o boleto', T('Pagar o boleto')],
  // Decisão: "preciso"/"tenho que" é lembrete (tarefa), mesmo com verbo de dinheiro.
  ['preciso pagar o boleto', T('Pagar o boleto')],
  ['tenho que pagar o boleto', T('Pagar o boleto')],
  ['lembrar de pagar o boleto amanhã', T('Pagar o boleto', { dueDate: AMANHA })],
  // Decisão: frase que começa com verbo no infinitivo, sem valor, é tarefa.
  ['pagar boleto sexta', T('Pagar boleto', { dueDate: proximo(5) })],
  ['adicionar tarefa estudar amanhã', T('Estudar', { dueDate: AMANHA, categoria: 'faculdade' })],
  ['preciso entregar relatório na sexta', T('Entregar relatório', { dueDate: proximo(5) })],
  ['tenho que renovar documento dia 20', T('Renovar documento', { dueDate: diaFuturo(20) })],
  ['lembrar de comprar presente semana que vem', T('Comprar presente', { dueDate: dia(7) })],
  ['adicionar tarefa entregar relatório do trabalho amanhã', T('Entregar relatório do trabalho', { categoria: 'trabalho', dueDate: AMANHA })],
  ['preciso terminar o projeto da empresa', T('Terminar o projeto da empresa', { categoria: 'trabalho' })],
  ['lembrar da reunião do trabalho', T('Reunião do trabalho', { categoria: 'trabalho' })],
  ['adicionar tarefa estudar matemática amanhã', T('Estudar matemática', { categoria: 'faculdade', dueDate: AMANHA })],
  ['preciso fazer a atividade da faculdade', T('Fazer a atividade da faculdade', { categoria: 'faculdade' })],
  ['lembrar de estudar para a prova', T('Estudar para a prova', { categoria: 'faculdade' })],
  ['adicionar tarefa treinar peito amanhã', T('Treinar peito', { categoria: 'academia', dueDate: AMANHA })],
  ['lembrar de fazer treino de pernas', T('Fazer treino de pernas', { categoria: 'academia' })],
  ['preciso ir para academia', T('Ir para academia', { categoria: 'academia' })],
  ['adicionar tarefa comprar ração', T('Comprar ração', { categoria: 'pessoal' })],
  ['lembrar de lavar o carro', T('Lavar o carro', { categoria: 'pessoal' })],
  ['pagar o boleto', T('Pagar o boleto', { categoria: 'pessoal' })],
  ['tirar o lixo amanhã', T('Tirar o lixo', { dueDate: AMANHA })],
  ['preciso comprar leite', T('Comprar leite')],
  ['preciso gastar 100 no mercado', T('Gastar 100 no mercado')],
]);

// ============================================================ 9. COMPROMISSOS
voz('C formatos', [
  ['agendar dentista amanhã às 14h', C('Dentista', AMANHA, '14:00')],
  ['marcar dentista amanhã 14h', C('Dentista', AMANHA, '14:00')],
  // Decisão: "tenho <coisa>" com dia ou hora é compromisso.
  ['tenho dentista amanhã às 14:00', C('Dentista', AMANHA, '14:00')],
  ['agendar reunião sexta às 9h', C('Reunião', proximo(5), '09:00')],
  ['marcar reunião às 15h', C('Reunião', HOJE, '15:00')],
  ['agendar almoço amanhã ao meio-dia', C('Almoço', AMANHA, '12:00')],
  ['agendar academia amanhã às 18h', C('Academia', AMANHA, '18:00')],
]);
voz('C horários', [
  ['agendar reunião às 8', C('Reunião', HOJE, '08:00')],
  ['agendar reunião às 08:30', C('Reunião', HOJE, '08:30')],
  ['agendar reunião às 8h30', C('Reunião', HOJE, '08:30')],
  ['agendar reunião 8 e meia', C('Reunião', HOJE, '08:30')],
  ['agendar reunião às 14', C('Reunião', HOJE, '14:00')],
  ['agendar reunião 14:30', C('Reunião', HOJE, '14:30')],
  ['agendar reunião às duas da tarde', C('Reunião', HOJE, '14:00')],
  ['agendar reunião às 2 da tarde', C('Reunião', HOJE, '14:00')],
  // dono, 10/10: "adicionar compromisso" é compromisso; 3:30 é de tarde
  ['adicionar compromisso exame dentista 3:30 dia 13/10', C('Exame dentista', ddmmFuturo(13, 10), '15:30')],
  ['adicionar compromisso exame dentista 15h30 dia 13/10', C('Exame dentista', ddmmFuturo(13, 10), '15:30')],
  ['novo compromisso dentista dia 13/10 às 3 e meia', C('Dentista', ddmmFuturo(13, 10), '15:30')],
  ['marcar consulta no dentista dia 13/10 às 9', C('Consulta no dentista', ddmmFuturo(13, 10), '09:00')],
  // dono, 28/10: "nova agenda" = novo compromisso (o "agenda" não fica no título)
  ['nova agenda 15/09 show de comédia', C('Show de comédia', ddmmFuturo(15, 9), null)],
  ['adicionar na agenda show de comédia dia 15/09 às 20h', C('Show de comédia', ddmmFuturo(15, 9), '20:00')],
  ['nova agenda show de comédia dia 15/09', C('Show de comédia', ddmmFuturo(15, 9), null)],
  ['reunião às 4 da manhã amanhã', C('Reunião', AMANHA, '04:00')],
  ['agendar reunião às 7 da noite', C('Reunião', HOJE, '19:00')],
]);
voz('C datas', [
  ['agendar dentista sexta às 14h', C('Dentista', proximo(5), '14:00')],
  ['agendar dentista na próxima sexta às 14h', C('Dentista', proximo(5), '14:00')],
  ['agendar dentista dia 20 às 14h', C('Dentista', diaFuturo(20), '14:00')],
  ['agendar dentista 20/10 às 14h', C('Dentista', ddmmFuturo(20, 10), '14:00')],
  ['agendar dentista semana que vem às 14h', C('Dentista', dia(7), '14:00')],
  // Decisão: "de manhã" sem hora = o dia, sem horário.
  ['agendar dentista amanhã de manhã', C('Dentista', AMANHA, null)],
]);
voz('C ambíguas', [
  ['reunião às 14', C('Reunião', HOJE, '14:00')],
  // Dono, 28/10 ("espero que seja mais flexível"): disse QUANDO, é
  // compromisso, mesmo sem "agendar/marcar/tenho" (antes era "não entendi").
  ['dentista às 14', C('Dentista', HOJE, '14:00')],
  ['amanhã dentista', C('Dentista', AMANHA, null)],
  ['15/09 show de comédia', C('Show de comédia', ddmmFuturo(15, 9), null)],
  ['tenho reunião amanhã', C('Reunião', AMANHA, null)],
  ['vou ao dentista amanhã', C('Dentista', AMANHA, null)],
  ['preciso ir ao dentista amanhã', T('Ir ao dentista', { dueDate: AMANHA })],
]);

// ============================================================ 10. NOTAS
// A nota guarda o texto COMO FOI DITO (acento, pontuação, maiúscula).
voz('N', [
  ['anotar ligar pro contador', N('Ligar pro contador')],
  ['anota ligar para o contador', N('Ligar para o contador')],
  ['nova nota comprar presente', N('Comprar presente')],
  ['nota: lembrar de trocar a senha', N('Lembrar de trocar a senha')],
  ['escrever comprar leite', N('Comprar leite')],
  ['anotar senha do wifi é 1234', N('Senha do wifi é 1234')],
  ['anotar reunião foi adiada para sexta', N('Reunião foi adiada para sexta')],
  ['anotar código do portão: 1234', N('Código do portão: 1234')],
  ['anotar comprar arroz, feijão e carne', N('Comprar arroz, feijão e carne')],
  ['anotar endereço da loja: Rua X, 123', N('Endereço da loja: Rua X, 123')],
  ['anotar o número é 9999-9999', N('O número é 9999-9999')],
  ['anotar João não vai amanhã', N('João não vai amanhã')],
  ['anotar café às 15h', N('Café às 15h')],
  ['anotar "reunião cancelada"', N('Reunião cancelada')],
  ['anotar senha do Wi-Fi é 1234', N('Senha do Wi-Fi é 1234')],
  ['anotar usuário: gastão', N('Usuário: gastão')],
  ['anotar preço: R$ 49,90', N('Preço: R$ 49,90')],
  ['anotar e-mail: teste@teste.com', N('E-mail: teste@teste.com')],
  ['anotar minha senha é 1234', N('Minha senha é 1234')],
  ['anotar o valor é 50', N('O valor é 50')],
  ['anotar a reunião é amanhã', N('A reunião é amanhã')],
  ['anotar João é responsável', N('João é responsável')],
  ['anotar 50', N('50')],
]);

// ============================================================ 11. REMOÇÃO
// Toda remoção pede confirmação na tela antes de apagar.
voz('R', [
  ['tirar o gasto de 50 do mercado', R('gasto', 'Mercado', 50)],
  ['apagar o gasto de 50 do mercado', R('gasto', 'Mercado', 50)],
  ['excluir o gasto de 100 do iFood', R('gasto', 'iFood', 100)],
  ['deletar a entrada de 500', R('entrada', '', 500)],
  ['cancelar a tarefa pagar boleto', R('tarefa', 'Pagar boleto', null)],
  ['apagar minha nota sobre o contador', R('nota', 'Contador', null)],
  ['excluir o compromisso com o dentista', R('compromisso', 'Dentista', null)],
  ['tirar 50 do mercado', R(null, 'Mercado', 50)],
  ['apaga o gasto de 50', R('gasto', '', 50)],
  ['apagar a tarefa de casa', R('tarefa', 'Casa', null)],
  ['cancelar minha reunião', R('compromisso', 'Reunião', null)],
  // Decisão: "a nota" sem dizer qual não dá pra achar — não faz nada.
  ['excluir a nota', null],
  ['tira o gasto de 50', R('gasto', '', 50)],
  ['tira 50', R(null, '', 50)],
  ['apaga 50', R(null, '', 50)],
  ['cancela 50', R(null, '', 50)],
  ['tirar 50', R(null, '', 50)],
  ['apagar 50', R(null, '', 50)],
]);

// ============================================================ 24. VOZ REAL
voz('V', [
  ['hoje eu fui no mercado e gastei cinquenta reais', G(50, 'Mercado', { date: HOJE })],
  ['acabei de pagar cinquenta reais no mercado', G(50, 'Mercado')],
  ['paguei agora cinquenta no mercado', G(50, 'Mercado')],
  ['ontem eu gastei uns cinquenta reais no mercado', G(50, 'Mercado', { date: ONTEM })],
  ['eu acho que gastei uns 80 no almoço', G(80, 'Almoço')],
  ['deu cinquenta e dois reais no restaurante', G(52, 'Restaurante')],
  ['o almoço ficou cinquenta reais', G(50, 'Almoço')],
  ['saiu cinquenta conto no mercado', G(50, 'Mercado')],
  ['hoje eu gastei... acho que foi cinquenta... no mercado', G(50, 'Mercado', { date: HOJE })],
  ['eu paguei cinquenta reais, não, foram cinquenta e cinco, no mercado', G(55, 'Mercado')],
  ['comprei um negócio no mercado por uns 30 reais', G(30, 'Mercado')],
  ['gastei tipo 100 reais no mercado', G(100, 'Mercado')],
  // erros de digitação
  ['gastei 50 no mercdo', G(50)],
  ['gastei cinqueta no mercado', G(50, 'Mercado')],
  ['pagui 50 no mercado', G(50, 'Mercado')],
  ['comprei 2 tenis por 100', G(100, '2x Tenis')],
  ['comprei dois tenis por 100', G(100, '2x Tenis')],
]);

// ============================================================ 25. NÃO FAZ NADA
// Gasto planejado LANÇA (o dono planeja gastos assim), com a data pra frente.
voz('Planejado', [
  ['vou gastar 100 no mercado amanhã', G(100, 'Mercado', { date: AMANHA })],
  ['acho que vou gastar 100', G(100, 'Gasto')],
  ['vou pagar 80 no dentista sexta', G(80, 'Dentista', { date: proximo(5) })],
  ['amanhã vou gastar 15 em passagem', G(15, 'Passagem', { date: AMANHA })],
  ['vou receber 500 de freela dia 20', E(500, 'Freela', { date: diaFuturo(20) })],
]);
voz('Nada', [
  ['quero comprar um tênis', null],
  // "vou <fazer> <quando>" sem valor = lembrete (dono, 28/10)
  ['vou comprar um tênis amanhã', T('Comprar um tênis', { dueDate: AMANHA })],
  ['vou pagar o boleto amanhã', T('Pagar o boleto', { dueDate: AMANHA })],
  ['vou treinar peito amanhã', T('Treinar peito', { dueDate: AMANHA })],
  ['treino de 3 séries', null],
  ['treino de 3 séries de 10', null],
  ['vou fazer 3 séries de supino', null],
  ['quero marcar dentista', null],
]);

// ============================================================ 26–28. AMBÍGUAS
voz('Ambíguas', [
  ['paguei 50', G(50, 'Gasto')],
  ['gastei 50', G(50, 'Gasto')],
  ['recebi 50', E(50, 'Entrada')],
  ['comprei', null],
  ['paguei', null],
  ['gastei', null],
  ['recebi', null],
  // Decisão: uma operação por frase. Duas operações de dinheiro juntas →
  // "não entendi" (pede pra falar uma de cada vez), nunca metade certa.
  ['paguei 50 no mercado e recebi 20 de troco', null],
  ['gastei 100 mas depois recebi 50', null],
  ['comprei um tênis por 300 e vendi por 200', null],
  ['paguei 100 no mercado, 50 na farmácia e 30 no posto', null],
  ['recebi meu salário e investi 1000 no CDB', null],
  ['gastei 100 no mercado e recebi 50 de volta', null],
  ['comprei um tênis e preciso lembrar de levar amanhã', null],
  ['paguei o dentista e quero anotar o horário', null],
  ['agendei o dentista e paguei a consulta', null],
  // O comando que abre a frase manda.
  ['preciso pagar o boleto e anotar isso', T('Pagar o boleto e anotar isso')],
  ['anotar que gastei 50 no mercado', N('Gastei 50 no mercado')],
  ['lembrar de pagar 50 no mercado amanhã', T('Pagar 50 no mercado', { dueDate: AMANHA })],
  ['agendar uma reunião sobre o gasto do mercado', C('Reunião sobre o gasto do mercado', HOJE, null)],
  ['nota sobre o investimento de 500 no CDB', N('Sobre o investimento de 500 no CDB')],
  ['tarefa para investir 1000 no mês que vem', T('Investir 1000')],
]);

// ============================================================ 12–14. TREINO
const X = (nome: string, series: number, reps: string, peso: number | null = null): Partial<ExercicioFalado> => ({ nome, series, reps, peso, remover: false });
treino('Treino básicos', [
  ['supino reto 4 de 12 com 40 quilos', X('Supino reto', 4, '12', 40)],
  ['supino reto 4x12 40kg', X('Supino reto', 4, '12', 40)],
  ['supino 4x10 com 40 kg', X('Supino', 4, '10', 40)],
  ['agachamento 3 séries de 8', X('Agachamento', 3, '8')],
  ['leg press 4x10 com 120kg', X('Leg press', 4, '10', 120)],
  ['rosca direta 4 de 12', X('Rosca direta', 4, '12')],
  ['tríceps pulley 3 de 15 com 30kg', X('Tríceps pulley', 3, '15', 30)],
  ['remada baixa 4x10 50kg', X('Remada baixa', 4, '10', 50)],
  ['rosca direta quatro de doze', X('Rosca direta', 4, '12')],
  ['supino três de dez com quarenta quilos', X('Supino', 3, '10', 40)],
  ['agachamento quatro séries de oito', X('Agachamento', 4, '8')],
  ['leg press cinco de dez com cento e vinte quilos', X('Leg press', 5, '10', 120)],
  ['agachamento 3 séries de 8 a 10', X('Agachamento', 3, '8-10')],
  ['supino 4 séries de 10 a 12 com 40kg', X('Supino', 4, '10-12', 40)],
  ['rosca 3 de 8-12', X('Rosca', 3, '8-12')],
  ['leg press 4x10-12 com 120kg', X('Leg press', 4, '10-12', 120)],
  ['supino 4x10 com 40', X('Supino', 4, '10', 40)],
  ['supino 4x10 com 40kg', X('Supino', 4, '10', 40)],
  ['supino 4x10 com 40 quilos', X('Supino', 4, '10', 40)],
  ['supino 4x10 usando 40 kg', X('Supino', 4, '10', 40)],
  ['supino 4x10 carga 40', X('Supino', 4, '10', 40)],
  ['supino 4x10 peso 40', X('Supino', 4, '10', 40)],
  ['supino reto 4x10 40kg', X('Supino reto', 4, '10', 40)],
  ['supino reto 4 x 10 40 kg', X('Supino reto', 4, '10', 40)],
  ['supino reto 4x 10 40kg', X('Supino reto', 4, '10', 40)],
  ['supino 4 de 10 40', X('Supino', 4, '10', 40)],
  ['supino 4 séries de 10 com 40', X('Supino', 4, '10', 40)],
  ['supino quatro series de dez com quarenta', X('Supino', 4, '10', 40)],
  ['exercício maluco 3x10', { ...X('Exercício maluco', 3, '10'), gif: null }],
  ['cadeira adutora 3x12', X('Cadeira adutora', 3, '12')],
  ['cadeira abdutora 3x15', X('Cadeira abdutora', 3, '15')],
  ['encolhimento 4x12', X('Encolhimento', 4, '12')],
  ['face pull 3x15', X('Face pull', 3, '15')],
]);

// Todo movimento do catálogo tem que vir com a animação.
const COM_ANIMACAO = [
  'supino reto', 'supino inclinado', 'supino declinado', 'agachamento', 'agachamento livre', 'leg press',
  'terra', 'levantamento terra', 'rosca direta', 'rosca alternada', 'rosca martelo', 'tríceps pulley',
  'tríceps testa', 'tríceps francês', 'remada baixa', 'remada curvada', 'puxada frontal', 'pulley',
  'desenvolvimento', 'desenvolvimento militar', 'elevação lateral', 'crucifixo', 'voador', 'panturrilha',
  'panturrilha sentado', 'abdominal', 'extensora', 'flexora', 'barra fixa', 'flexão', 'afundo', 'glúteo',
];
for (const nome of COM_ANIMACAO) {
  const e = interpretarExercicio(nome);
  total++;
  if (!e || e.remover || !e.exerciseId || e.series !== 3) {
    falhas++;
    console.log(`ERRO [Treino nomes] "${nome}" sem animação/defaults: ${JSON.stringify(e)}`);
  }
}

const RM = (nome: string): Partial<ExercicioFalado> => ({ nome, remover: true });
treino('Treino remover', [
  ['tira o supino', RM('Supino')],
  ['remove o supino', RM('Supino')],
  ['apaga o supino', RM('Supino')],
  ['exclui o supino', RM('Supino')],
  ['deleta o supino', RM('Supino')],
  ['tirar agachamento', RM('Agachamento')],
  ['remove a rosca direta', RM('Rosca direta')],
  ['apaga o exercício leg press', RM('Leg press')],
  // "tira o lixo": vira "remover Lixo" e a tela responde "Não achei" — nada
  // é apagado, porque não existe exercício com esse nome.
  ['tira o lixo', RM('Lixo')],
  ['vou tirar o supino amanhã', null],
  ['preciso tirar foto do treino', null],
  ['tira 40 no supino', null],
  ['tirei 40kg no supino', null],
]);

console.log(`\nbateria: ${total - falhas}/${total} certos`);
if (falhas) process.exit(1);

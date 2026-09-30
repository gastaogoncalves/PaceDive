import { TASK_CATEGORIES, type TaskCategory } from '../data/types';
import { addDays, todayISO } from './date';

// Interpretador de comando falado.
//
// PRECISA DE IA? Não, e a divisão é esta:
//
//   1. voz -> texto   : o ANDROID/iOS já faz, on-device e de graça. Não é um
//                       serviço meu, não custa nada e funciona offline.
//   2. texto -> ação  : é isto aqui. Comando de app é linguagem pequena e
//                       previsível ("adicionar tarefa X", "gastei 50 no
//                       mercado"), então gramática determinística resolve —
//                       de graça, instantânea e reproduzível.
//
// Mesma lógica do classificador de extrato: quando não entendo, devolvo null
// em vez de chutar. É aí, e só aí, que IA valeria a pena.

export type Intencao =
  | { tipo: 'tarefa'; titulo: string; categoria: TaskCategory; dueDate: string | null }
  | {
      tipo: 'gasto';
      desc: string;
      /** Valor DE CADA parcela quando parcelado; o valor cheio quando não. */
      valor: number;
      fixo: boolean;
      parcelas?: Parcelamento;
      /** "hoje", "ontem", "amanhã" ditos na frase. Nulo = hoje. */
      date?: string | null;
    }
  | { tipo: 'entrada'; desc: string; valor: number; date?: string | null }
  | {
      /** "investimento de 1414,38 reais em CDB 130%", "apliquei 500 no Tesouro Selic". */
      tipo: 'investimento';
      produto: string;
      /** Banco dito na frase ("no Nubank"); nulo = não disse. */
      instituicao: string | null;
      /** "130% do CDI", "12% ao ano"; nulo = não disse. */
      taxa: string | null;
      valor: number;
      date?: string | null;
    }
  | { tipo: 'nota'; titulo: string }
  | { tipo: 'evento'; titulo: string; date: string; time: string | null }
  | {
      /** "tirar o gasto de 50 do mercado", "apagar a tarefa comprar pão". */
      tipo: 'remover';
      /** O que tirar. Nulo = não disse; com valor, procura em gasto e entrada. */
      alvo: AlvoDeRemocao | null;
      /** As palavras pra achar o item ("mercado", "comprar pão"). */
      busca: string;
      valor: number | null;
    };

export type AlvoDeRemocao = 'gasto' | 'entrada' | 'tarefa' | 'nota' | 'compromisso';

export interface Parcelamento {
  /** Quantas parcelas no total. */
  total: number;
  /** Qual delas é esta compra — 1 quando você diz "primeira parcela". */
  atual: number;
  periodo: 'mensal' | 'quinzenal' | 'semanal';
}

const limpar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();


/**
 * Devolve às palavras da descrição a forma com que foram DITAS.
 *
 * A frase é normalizada pra ser lida — tudo minúsculo e sem acento, porque é
 * assim que "Paguei" e "paguei" casam com o mesmo gatilho. Só que a
 * normalização vazava pro que aparece na tela: "Wellhub da Giovana" virava
 * "Wellhub da giovana", "farmácia" virava "farmacia". O reconhecimento de voz
 * do celular já tinha acertado maiúscula e acento; era o app que desfazia.
 *
 * Por palavra, e sem expressão regular: a chave é a palavra normalizada, o
 * valor é como ela veio.
 */
const PONTUACAO = '.,!?;:';

function semPontuacaoNasPontas(palavra: string): string {
  let inicio = 0;
  let fim = palavra.length;
  while (inicio < fim && PONTUACAO.includes(palavra[inicio])) inicio++;
  while (fim > inicio && PONTUACAO.includes(palavra[fim - 1])) fim--;
  return palavra.slice(inicio, fim);
}

function comoFoiDito(texto: string, original: string): string {
  const formas = new Map<string, string>();
  for (const bruta of original.split(' ')) {
    const palavra = semPontuacaoNasPontas(bruta);
    if (palavra) formas.set(limpar(palavra), palavra);
  }

  const restaurado = texto
    .split(' ')
    .map((p) => {
      const forma = formas.get(limpar(p));
      // Ligação ("de", "da", "no") fica minúscula mesmo que a frase tenha
      // começado com ela: "De" no meio da descrição pareceria erro.
      if (!forma || forma.length <= 2) return p;
      return forma;
    })
    .join(' ');

  return restaurado.charAt(0).toUpperCase() + restaurado.slice(1);
}

// --------------------------------------------------------------------- datas
const DIAS_SEMANA: Record<string, number> = {
  domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6,
};

/** Acha uma referência de data e devolve a data + a frase sem ela. */
function extrairData(texto: string): { date: string | null; resto: string } {
  const hoje = todayISO();

  const simples: [RegExp, string][] = [
    [/\b(hoje|agora)\b/, hoje],
    [/\b(amanha)\b/, addDays(hoje, 1)],
    [/\b(depois de amanha)\b/, addDays(hoje, 2)],
    [/\b(semana que vem|proxima semana)\b/, addDays(hoje, 7)],
  ];
  for (const [re, date] of simples) {
    if (re.test(texto)) return { date, resto: texto.replace(re, ' ') };
  }

  // "na sexta", "sexta feira" -> próxima ocorrência desse dia
  const dia = texto.match(/\b(?:na|no|)\s*(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:\s*-?\s*feira)?\b/);
  if (dia) {
    const alvo = DIAS_SEMANA[dia[1]];
    const atual = new Date().getDay();
    const delta = (alvo - atual + 7) % 7 || 7; // sempre a PRÓXIMA
    return { date: addDays(hoje, delta), resto: texto.replace(dia[0], ' ') };
  }

  // "dia 20"
  const diaMes = texto.match(/\bdia (\d{1,2})\b/);
  if (diaMes) {
    const d = Number(diaMes[1]);
    const agora = new Date();
    // se o dia já passou neste mês, entende como o mês que vem
    const mes = d < agora.getDate() ? agora.getMonth() + 1 : agora.getMonth();
    const data = new Date(agora.getFullYear(), mes, d);
    const iso = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
    return { date: iso, resto: texto.replace(diaMes[0], ' ') };
  }

  return { date: null, resto: texto };
}

/** "as 14h", "as 14:30", "as 9 horas" */
function extrairHora(texto: string): { time: string | null; resto: string } {
  const m = texto.match(/\b(?:as|às)?\s*(\d{1,2})(?::(\d{2}))?\s*(?:h|horas|hrs)?\b(?!\s*(?:reais|real))/);
  if (!m) return { time: null, resto: texto };
  const h = Number(m[1]);
  if (h > 23) return { time: null, resto: texto };
  // um número solto sem "h"/"as" é ambíguo demais pra virar horário
  if (!/h|hora|as |às /.test(m[0])) return { time: null, resto: texto };
  return {
    time: `${String(h).padStart(2, '0')}:${m[2] ?? '00'}`,
    resto: texto.replace(m[0], ' '),
  };
}

/**
 * Valor em reais: "50", "50,90", "1.200,50", "50 reais", "50 conto".
 *
 * Quando a frase tem MAIS DE UM número — "12 ovos por 15" — o primeiro é a
 * quantidade, não o preço. Então o candidato vencedor é, em ordem:
 *   1. o que vem depois de "por"/"a"/"R$"   ("...por 15")
 *   2. o seguido de "reais"/"conto"          ("50 reais...")
 *   3. o último da frase                     (o preço costuma fechar a fala)
 */
function extrairValor(texto: string, marca = ' '): { valor: number | null; resto: string } {
  // O `(?!\d)` importa: sem ele "1414,38" casava só "141" (a primeira forma,
  // de até 3 dígitos, aceitava parar no meio do número).
  const NUM =
    /(^|\s|r\$\s?|por\s|a\s)(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?(?!\d)|\d+(?:[.,]\d{1,2})?(?!\d))(\s*mil\b)?\s*(reais|real|conto|pila)?/g;

  const achados = [...texto.matchAll(NUM)].map((m) => ({
    texto: m[0],
    numero: m[2],
    mil: !!m[3],
    aposPreposicao: /por\s|a\s|r\$/.test(m[1]),
    comMoeda: !!m[4] || !!m[3],
  }));
  if (achados.length === 0) return { valor: null, resto: texto };

  // "gastei 30 em 3 cervejas": 30 é o preço (vem colado no verbo) e 3 é a
  // quantidade. Já em "12 ovos por 15", o "por" manda e o preço é 15.
  const comecaComNumero = /^\s*\d/.test(texto);

  const escolhido =
    achados.find((a) => a.aposPreposicao) ??
    (comecaComNumero ? achados[0] : undefined) ??
    achados.find((a) => a.comMoeda) ??
    achados[achados.length - 1];

  // "1.200,50" -> 1200.50   |   "50,90" -> 50.90   |   "50.90" -> 50.90
  let bruto = escolhido.numero;
  if (bruto.includes(',')) bruto = bruto.replace(/\./g, '').replace(',', '.');
  // "1.000" / "12.500": ponto de milhar (3 dígitos depois), não decimal.
  else if (/^\d{1,3}(\.\d{3})+$/.test(bruto)) bruto = bruto.replace(/\./g, '');
  // "2 mil", "1,5 mil"
  const valor = parseFloat(bruto) * (escolhido.mil ? 1000 : 1);
  if (!Number.isFinite(valor) || valor <= 0) return { valor: null, resto: texto };

  return { valor, resto: texto.replace(escolhido.texto, marca) };
}

// A categoria é só uma DICA: a palavra CONTINUA no título. Antes eu removia,
// e "entregar o trabalho da faculdade" virava "entregar o da faculdade" —
// "trabalho" ali é substantivo do título, não rótulo.
function extrairCategoria(texto: string): { categoria: TaskCategory; resto: string } {
  const apelidos: Record<TaskCategory, RegExp> = {
    trabalho: /\b(trabalho|servico|job)\b/,
    faculdade: /\b(faculdade|facul|aula|estudo|universidade)\b/,
    academia: /\b(academia|treino|gym)\b/,
    pessoal: /\b(pessoal)\b/,
  };
  for (const cat of TASK_CATEGORIES) {
    const re = apelidos[cat];
    if (re.test(texto)) return { categoria: cat, resto: texto };
  }
  return { categoria: 'pessoal', resto: texto };
}

// Preposição e artigo sobram nas duas pontas depois que a data e o valor saem:
// "gastei 50 no mercado" deixa "no mercado", e "adicionar gasto de 99 na
// academia" deixa "de na academia". Limpa até parar de mudar.
// qualquer palavra, e "academia" viraria "cademia".
const INICIO = /^(de|do|da|dos|das|com|no|na|nos|nas|em|para|pra|pro|por|o|a|os|as|um|uma)\b\s*/;
// "por" no fim sobra sempre que o valor vem depois: "dois guarda-chuvas POR 67,98"
const FIM = /\s*\b(de|do|da|com|no|na|em|para|pra|pro|por|a|ao)\s*$/;

// Números por extenso: quem fala diz "dois guarda-chuvas", não "2".
const EXTENSO: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6,
  sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20,
};

const ORDINAIS: Record<string, number> = {
  primeira: 1, primeiro: 1, segunda: 2, segundo: 2, terceira: 3, terceiro: 3,
  quarta: 4, quarto: 4, quinta: 5, quinto: 5, sexta: 6, sexto: 6,
  setima: 7, setimo: 7, oitava: 8, oitavo: 8, nona: 9, nono: 9, decima: 10, decimo: 10,
};

const numeroDe = (bruto: string): number | null => {
  if (/^\d+$/.test(bruto)) return Number(bruto);
  return ORDINAIS[bruto] ?? EXTENSO[bruto] ?? null;
};

/**
 * Separa o parcelamento da frase.
 *
 * Roda ANTES da extração de valor, e isso não é detalhe: em "primeira parcela
 * de 4 de 155,69", o "4" é contagem de parcelas, não dinheiro. Se o valor
 * fosse lido primeiro, ele levaria o 4 e o gasto viraria R$ 4.
 *
 * Reconhece o que se fala de verdade:
 *   "primeira parcela de 4 de 155,69"   -> 1 de 4
 *   "parcela 2 de 6"                    -> 2 de 6
 *   "parcelado em 10"                   -> 1 de 10
 *   "4x de 155,69"                      -> 1 de 4
 *   "em 3 vezes"                        -> 1 de 3
 *
 * O período sai de "quinzenal", "semanal" ou "mensal" dito em qualquer lugar
 * da frase; sem nada disso, mensal, que é como quase todo parcelamento é.
 */
function extrairParcelas(texto: string): { parcelas: Parcelamento | null; resto: string } {
  let resto = texto;

  let periodo: Parcelamento['periodo'] = 'mensal';
  if (/\bquinzena(l|is)?\b/.test(resto)) periodo = 'quinzenal';
  else if (/\bsemana(l|is)?\b/.test(resto)) periodo = 'semanal';
  resto = resto.replace(/\b(quinzena(l|is)?|semana(l|is)?|mensa(l|is)?)\b/g, ' ');

  // "parcela 2 de 6": o número da vez vem DEPOIS da palavra.
  let m = resto.match(/\bparcela\s+(\d+)\s+de\s+(\d+)\b/);
  if (m) {
    const atual = Number(m[1]);
    const total = Number(m[2]);
    if (total >= 2 && atual >= 1 && atual <= total) {
      resto = resto.replace(m[0], ' ');
      return { parcelas: { total, atual, periodo }, resto };
    }
  }

  // "primeira parcela de 4": o ordinal vem ANTES.
  m = resto.match(/\b([a-zç]+|\d+)[ªaº°]?\s+parcela\s*(?:de|em)?\s*(\d+)?\b/);
  if (m) {
    const atual = numeroDe(m[1]) ?? 1;
    const total = m[2] ? Number(m[2]) : atual;
    if (total >= 2 && atual >= 1 && atual <= total) {
      resto = resto.replace(m[0], ' ');
      return { parcelas: { total, atual, periodo }, resto };
    }
  }

  // "parcela de 4" (sem ordinal antes)
  m = resto.match(/\bparcela(?:do|s)?\s*(?:de|em)\s*(\d+)\b/);
  if (m) {
    const total = Number(m[1]);
    if (total >= 2) {
      resto = resto.replace(m[0], ' ');
      return { parcelas: { total, atual: 1, periodo }, resto };
    }
  }

  // "4x", "4 vezes", "em 3 vezes"
  m = resto.match(/\b(?:em\s+)?(\d+)\s*(?:x|vezes)\b/);
  if (m) {
    const total = Number(m[1]);
    if (total >= 2) {
      resto = resto.replace(m[0], ' ');
      return { parcelas: { total, atual: 1, periodo }, resto };
    }
  }

  return { parcelas: null, resto: texto };
}

/** Separa a quantidade do começo da descrição. */
function extrairQuantidade(texto: string): { qtd: number | null; resto: string } {
  const m = texto.match(/^(\d{1,3}|[a-zç]+)\s+(.+)$/);
  if (!m) return { qtd: null, resto: texto };

  const bruto = m[1];
  const qtd = /^\d+$/.test(bruto) ? Number(bruto) : EXTENSO[bruto];
  // "1x alguma coisa" não agrega nada, então só conta de 2 pra cima
  if (!qtd || qtd < 2) return { qtd: null, resto: texto };

  return { qtd, resto: m[2] };
}

/** Plural simples, pra "2x guarda-chuvas" virar "2x guarda-chuva". */
function singular(palavra: string): string {
  if (/oes$/.test(palavra)) return palavra.replace(/oes$/, 'ao');
  if (/ns$/.test(palavra)) return palavra.replace(/ns$/, 'm');
  if (/[^s]s$/.test(palavra) && palavra.length > 3) return palavra.slice(0, -1);
  return palavra;
}

const arrumar = (s: string) => {
  let t = s.replace(/\s+/g, ' ').trim();
  let antes = '';
  while (t !== antes) {
    antes = t;
    t = t.replace(INICIO, '').replace(FIM, '').trim();
  }
  return t.charAt(0).toUpperCase() + t.slice(1);
};

// ------------------------------------------------------------------ gatilhos
const GATILHOS: { tipo: Intencao['tipo']; re: RegExp }[] = [
  // Investimento ANTES de tudo: "investimento de 1414,38 em CDB 130%" caía no
  // "achar dinheiro na frase" e virava GASTO de R$ 130 (o número do 130%).
  { tipo: 'investimento', re: /^(novo investimento|investimento|investi|investir|apliquei|aplicar|aplicacao|apliquei)\b/ },
  // "primeira parcela de 4 de 155,69 no capacete" não começa com verbo
  // nenhum — quem fala de parcela já está falando de gasto.
  // "gasto" pode vir qualificado antes do valor — "gasto fixo de 90",
  // "gasto mensal de 90", "despesa de 90". O gatilho antigo só aceitava
  // "gasto de" colado, e a frase mais natural pra conta fixa não casava.
  { tipo: 'gasto', re: /^(gastei|paguei|comprei|gasto|despesa|adicionar gasto|novo gasto|lancar gasto|[a-zç]+[ªaº°]?\s*parcela|parcela|parcelado)\b/ },
  { tipo: 'entrada', re: /^(recebi|entrada de|ganhei|adicionar entrada|nova entrada|caiu)\b/ },
  { tipo: 'evento', re: /^(agendar|marcar|compromisso|evento|reuniao)\b/ },
  { tipo: 'nota', re: /^(anotar|anota|nota|nova nota|escrever)\b/ },
  { tipo: 'tarefa', re: /^(adicionar tarefa|nova tarefa|tarefa|adicionar|lembrar de|lembrar|preciso de|preciso|tenho que)\b/ },
];

// ------------------------------------------------------------------ remover
//
// "Tirar"/"apagar"/"excluir" só vira remoção quando a frase diz O QUE tirar
// (gasto, tarefa, nota…) ou traz um valor — senão "tirar o lixo amanhã" é
// uma tarefa, não um pedido pra apagar alguma coisa.
const VERBO_REMOVER = /^(tirar|tira|tire|remover|remove|remova|apagar|apaga|apague|excluir|exclui|exclua|deletar|deleta|delete|cancelar|cancela)\b/;
const ALVOS: [RegExp, AlvoDeRemocao][] = [
  [/\b(gastos?|despesas?|compras?)\b/, 'gasto'],
  [/\b(entradas?|recebimentos?)\b/, 'entrada'],
  [/\b(tarefas?)\b/, 'tarefa'],
  [/\b(notas?|anotac(ao|oes))\b/, 'nota'],
  [/\b(compromissos?|eventos?|reuni(ao|oes))\b/, 'compromisso'],
];

function interpretarRemocao(texto: string, falado: string): Intencao | null {
  if (!VERBO_REMOVER.test(texto)) return null;
  let resto = texto.replace(VERBO_REMOVER, ' ');
  let alvo: AlvoDeRemocao | null = null;
  for (const [re, a] of ALVOS) {
    if (re.test(resto)) {
      alvo = a;
      resto = resto.replace(re, ' ');
      break;
    }
  }
  const { valor, resto: semValor } = /\d/.test(resto) ? extrairValor(resto) : { valor: null, resto };
  if (!alvo && valor === null) return null;
  const busca = arrumar(semValor.replace(/\b(o|a|os|as|aquele|aquela|meu|minha|ultimo|ultima|reais|real)\b/g, ' '));
  if (!busca && valor === null) return null;
  return { tipo: 'remover', alvo, busca: busca ? comoFoiDito(busca, falado) : '', valor };
}

// ------------------------------------------------------ dinheiro em fala livre
//
// Os gatilhos acima só valem no COMEÇO da frase ("gastei…", "recebi…"). Fala
// de verdade raramente começa assim: põe o contexto antes — "hoje eu gastei",
// "amanhã vou gastar", "tem um gasto fixo", "minha avó me deu", "meu sapato
// quebrou, ficou em 30 o conserto". Cinco frases reais, e as cinco voltavam
// "não entendi".
//
// Quando nenhum gatilho casa, esta leitura procura o dinheiro na frase
// inteira. Ela só assume que é dinheiro com um sinal claro — "r$", "reais",
// "por mês", ou um verbo de gasto ou de ganho junto com um número —, pra não
// transformar "reunião às 14" ou "treino de 3 séries" num lançamento.

const SINAL_DE_MOEDA = /(r\$|\breais\b|\breal\b|\bcontos?\b|\bpila\b|\bpor mes\b|\bao mes\b)/;

const VERBO_DE_GANHO =
  /\b(recebi|recebo|vou receber|ganhei|ganho|vou ganhar|me deu|me deram|me pagou|me pagaram|me mandou|me mandaram|me transferiu|me passou|me devolveu|caiu|entrou|rendeu|vendi|vendo|vendemos|reembolso)\b/g;

// "deu" é gasto ("deu 23 o lanche"), mas "me deu" é ganho. Por isso os verbos
// de gasto são procurados DEPOIS de tirar os de ganho da frase — senão "minha
// avó me deu 40" viraria gasto pelo "deu".
const VERBO_DE_GASTO =
  /\b(gastei|gasto|gastar|gastando|paguei|pago|pagar|pagando|comprei|compro|comprar|comprando|custou|custa|custar|ficou em|saiu por|saiu|deu|coloquei|abasteci|conserto|despesa)\b/;

const FIXO = /\b(fixo|fixa|todo mes|todos os meses|mensal|mensalidade|assinatura|por mes|ao mes)\b/;

// O que é contexto e não é o nome do lançamento. A ordem importa: as
// expressões de várias palavras saem antes das de uma, senão "me deu" perderia
// o "me" e sobraria um "deu" solto.
const RUIDO = [
  'todos os meses', 'todo mes', 'por mes', 'ao mes', 'vou receber', 'vou ganhar',
  'vou gastar', 'vou pagar', 'vou comprar', 'me deram', 'me pagaram', 'me mandaram',
  'me deu', 'me pagou', 'me mandou', 'me transferiu', 'me passou', 'me devolveu',
  'ficou em', 'saiu por', 'tem um', 'tem uma', 'tenho um', 'tenho uma', 'teve um',
  'teve uma', 'foi de', 'deu problema',
  'hoje', 'ontem', 'anteontem', 'amanha', 'agora', 'eu', 'vou', 'vai', 'ia',
  'gastei', 'gasto', 'gastar', 'gastando', 'paguei', 'pago', 'pagar', 'pagando',
  'comprei', 'compro', 'comprar', 'comprando', 'custou', 'custa', 'custar', 'ficou',
  'saiu', 'deu', 'veio', 'vieram', 'coloquei', 'abasteci',
  'recebi', 'recebo', 'receber', 'ganhei', 'ganho', 'ganhar', 'caiu', 'entrou',
  'rendeu', 'vendi', 'vendo', 'vendemos',
  'fixo', 'fixa', 'mensal', 'mensalidade', 'despesa',
  // o porquê, não o quê: "o sapato QUEBROU" explica, não nomeia
  'quebrou', 'quebrei', 'estragou', 'furou',
  'r$', 'reais', 'real', 'contos', 'conto', 'pila',
];

/** Tira o ruído por palavra inteira — sem expressão regular montada em texto. */
function semRuido(trecho: string): string {
  let t = ` ${trecho.replace(/\s+/g, ' ').trim()} `;
  let antes = '';
  while (t !== antes) {
    antes = t;
    for (const r of RUIDO) t = t.split(` ${r} `).join(' ');
    // "a academia é 120": o "é" (já sem acento) sobra no fim do trecho que
    // vem antes do valor. Só no FIM, porque no meio ele pode ser "arroz e
    // feijão".
    if (t.endsWith(' e ')) t = t.slice(0, -2);
  }
  return arrumar(t);
}

// Serviço genérico: sozinho não diz nada ("conserto"), então ganha o objeto
// que veio antes na frase — "meu sapato quebrou, ficou em 30 o conserto" vira
// "Conserto de sapato".
const SERVICOS = new Set([
  'conserto', 'consulta', 'manutencao', 'reparo', 'corte', 'lavagem', 'frete',
  'taxa', 'revisao', 'troca', 'instalacao', 'reforma', 'limpeza',
]);

const POSSESSIVO = /^(meu|minha|meus|minhas|o|a|os|as)\s+/;

const MESES = [
  'janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

const doisDigitos = (n: number) => String(n).padStart(2, '0');

/** Data válida (31/02 não existe) em ISO, ou null. `mes` começa em 0. */
function dataValida(ano: number, mes: number, dia: number): string | null {
  const d = new Date(ano, mes, dia);
  if (d.getMonth() !== mes || d.getDate() !== dia) return null;
  return `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
}

// "no dia", "em", "dia" — o que vem antes da data e sai junto com ela.
const ANTES_DA_DATA = String.raw`\b(?:(?:no|em)\s+)?(?:dia\s+)?`;

/**
 * A data de um lançamento dita em qualquer lugar da frase, e a frase sem ela.
 *
 * Dinheiro que se lança quase sempre JÁ foi gasto: "dia 25" e "sexta" são o
 * dia 25 e a sexta mais recentes, não os próximos (ao contrário de tarefa e
 * compromisso, que olham pra frente). E a data sai da frase ANTES do valor:
 * antes, em "4,19 de cerveja no dia 25/09", o 25 virava o valor.
 */
export function extrairDataPassada(texto: string): { date: string | null; resto: string } {
  const hoje = todayISO();
  const [ano, mes, dia] = hoje.split('-').map(Number);
  const achou = (date: string | null, trecho: string) =>
    date ? { date, resto: texto.replace(trecho, ' ') } : null;

  const relativos: [RegExp, number][] = [
    [/\banteontem\b/, -2],
    [/\bontem\b/, -1],
    [/\bamanha\b/, 1],
    [/\bhoje\b/, 0],
  ];
  for (const [re, delta] of relativos) {
    const m = texto.match(re);
    if (m) return { date: addDays(hoje, delta), resto: texto.replace(m[0], ' ') };
  }

  // "25/09", "dia 25/9/2026". Só barra e hífen: ponto é decimal ("10.5").
  let m = texto.match(new RegExp(`${ANTES_DA_DATA}(\\d{1,2})\\s*[/-]\\s*(\\d{1,2})(?:\\s*[/-]\\s*(\\d{4}|\\d{2}))?\\b`));
  if (m) {
    const d = Number(m[1]);
    const mm = Number(m[2]) - 1;
    let a = m[3] ? Number(m[3]) : ano;
    if (m[3] && m[3].length === 2) a += 2000;
    let date = dataValida(a, mm, d);
    // Sem ano e ainda por vir: é do ano passado ("30/12" dito em janeiro).
    if (date && !m[3] && date > hoje) date = dataValida(a - 1, mm, d);
    const r = achou(date, m[0]);
    if (r) return r;
  }

  // "25 de setembro", "dia 25 de setembro de 2026"
  m = texto.match(new RegExp(`${ANTES_DA_DATA}(\\d{1,2})\\s+de\\s+(${MESES.join('|')})(?:\\s+de\\s+(\\d{4}))?\\b`));
  if (m) {
    const d = Number(m[1]);
    const mm = MESES.indexOf(m[2]);
    let date = dataValida(m[3] ? Number(m[3]) : ano, mm, d);
    if (date && !m[3] && date > hoje) date = dataValida(ano - 1, mm, d);
    const r = achou(date, m[0]);
    if (r) return r;
  }

  // "dia 25": deste mês, ou do mês passado se ainda não chegou.
  m = texto.match(/\b(?:(?:no|em)\s+)?dia\s+(\d{1,2})\b/);
  if (m) {
    const d = Number(m[1]);
    const r = achou(d > dia ? dataValida(ano, mes - 2, d) : dataValida(ano, mes - 1, d), m[0]);
    if (r) return r;
  }

  // "sexta", "na sexta-feira", "sábado passado": o mais recente, antes de hoje.
  m = texto.match(
    /\b(?:(?:no|na|nesse|nessa|esse|essa|este|esta|ultimo|ultima)\s+)?(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:\s*-?\s*feira)?(?:\s+passad[oa])?\b/,
  );
  if (m) {
    const atual = new Date(ano, mes - 1, dia).getDay();
    const delta = (atual - DIAS_SEMANA[m[1]] + 7) % 7 || 7;
    return { date: addDays(hoje, -delta), resto: texto.replace(m[0], ' ') };
  }

  return { date: null, resto: texto };
}

/**
 * O nome do lançamento, a partir do que sobrou em volta do valor.
 *
 * A preposição colada no valor sai junto com ele: em "reembolso de 60 do
 * trabalho", o "de" é do "60", e deixá-lo produzia "Reembolso de do trabalho".
 */
function nomeEmVolta(resto: string, marca: string, falado: string): string {
  const semPreposicao = resto.replace(/\b(de|em|por|a|no|na)\s*§/, marca);
  const [antesBruto, depoisBruto = ''] = semPreposicao.split(marca);
  const antes = semRuido(antesBruto);
  const depois = semRuido(depoisBruto);

  // Comparação em minúsculas: `arrumar` devolve com a primeira letra
  // maiúscula, e "Conserto" não casava com a lista — o nome saía só
  // "Conserto", sem o sapato.
  let nome: string;
  if (depois && SERVICOS.has(depois.toLowerCase()) && antes) {
    nome = `${depois.toLowerCase()} de ${antes.toLowerCase().replace(POSSESSIVO, '')}`;
  } else if (antes && depois) {
    // Os dois lados têm conteúdo ("reembolso … do trabalho"): juntos dizem
    // mais que qualquer um sozinho. Junta o texto CRU e limpa depois — limpar
    // cada lado antes arrancaria o "do" da frente do segundo, e sairia
    // "Reembolso trabalho".
    nome = semRuido(`${antesBruto} ${depoisBruto}`).toLowerCase();
  } else {
    nome = depois || antes;
  }
  return nome ? comoFoiDito(nome, falado) : '';
}

function interpretarDinheiro(frase: string, falado: string): Intencao | null {
  // A data sai primeiro: o número dela não pode virar valor.
  const { date, resto: texto } = extrairDataPassada(frase);
  const ganho = new RegExp(VERBO_DE_GANHO.source).test(texto);
  const semGanho = texto.replace(VERBO_DE_GANHO, ' ');
  const gasto = VERBO_DE_GASTO.test(semGanho);
  const temNumero = /\d/.test(texto);

  // Sem sinal claro de dinheiro, não é dinheiro. É o que protege "reunião às
  // 14" e "treino de 3 séries" de virarem lançamento.
  if (!temNumero || !(SINAL_DE_MOEDA.test(texto) || ganho || gasto)) return null;

  const MARCA = '§';
  const { valor, resto } = extrairValor(texto, MARCA);
  if (valor === null) return null;

  const desc = nomeEmVolta(resto, MARCA, falado);

  if (ganho && !gasto) {
    return { tipo: 'entrada', desc: desc || 'Entrada', valor, date };
  }
  return { tipo: 'gasto', desc: desc || 'Gasto', valor, fixo: FIXO.test(texto), date };
}

// ------------------------------------------------------------------ investimento

const PRODUTOS: [RegExp, string][] = [
  [/\btesouro selic\b/, 'Tesouro Selic'],
  [/\btesouro ipca\+?/, 'Tesouro IPCA+'],
  [/\btesouro prefixado\b/, 'Tesouro Prefixado'],
  [/\btesouro( direto)?\b/, 'Tesouro Direto'],
  [/\bcdb\b/, 'CDB'],
  [/\blci\b/, 'LCI'],
  [/\blca\b/, 'LCA'],
  [/\bcri\b/, 'CRI'],
  [/\bcra\b/, 'CRA'],
  [/\bpoupanca\b/, 'Poupança'],
  [/\bcaixinhas?\b/, 'Caixinha'],
  [/\bdebentures?\b/, 'Debênture'],
  [/\bfii|fundos? imobiliarios?\b/, 'FII'],
  [/\bfundos?\b/, 'Fundo'],
  [/\bacoes|acao\b/, 'Ações'],
];
/** Produtos que rendem "% do CDI" — "CDB 130%" quer dizer 130% do CDI. */
const ATRELADO_AO_CDI = ['CDB', 'LCI', 'LCA', 'CRI', 'CRA', 'Caixinha'];

const BANCOS: [RegExp, string][] = [
  [/\bnubank|\bnu\b/, 'Nubank'],
  [/\bitau\b/, 'Itaú'],
  [/\bbradesco\b/, 'Bradesco'],
  [/\binter\b/, 'Inter'],
  [/\bc6\b/, 'C6 Bank'],
  [/\bxp\b/, 'XP'],
  [/\brico\b/, 'Rico'],
  [/\bbtg\b/, 'BTG Pactual'],
  [/\bsantander\b/, 'Santander'],
  [/\bcaixa( economica)?\b/, 'Caixa'],
  [/\bbanco do brasil|\bbb\b/, 'Banco do Brasil'],
  [/\bpicpay\b/, 'PicPay'],
  [/\bmercado pago\b/, 'Mercado Pago'],
  [/\bpagbank|pagseguro\b/, 'PagBank'],
  [/\bsofisa\b/, 'Sofisa'],
  [/\bneon\b/, 'Neon'],
];

function interpretarInvestimento(texto: string): Intencao | null {
  const { date, resto: semData } = extrairDataPassada(texto);
  let r = ` ${semData} `;

  // A TAXA sai antes do valor: o "130" de "130%" não é dinheiro.
  let taxa: string | null = null;
  const t = r.match(/(\d+(?:[.,]\d+)?)\s*(?:%|por ?cento)(\s*(?:do|de|da)\s*cdi|\s*(?:ao ano|a\.?a\.?))?/);
  if (t) {
    const n = t[1].replace('.', ',');
    taxa = t[2] ? (/cdi/.test(t[2]) ? `${n}% do CDI` : `${n}% ao ano`) : `${n}%`;
    r = r.replace(t[0], ' ');
  }

  const { valor, resto } = extrairValor(r.trim());
  if (valor === null) return null;

  const produto = PRODUTOS.find(([re]) => re.test(resto))?.[1] ?? null;
  const instituicao = BANCOS.find(([re]) => re.test(resto))?.[1] ?? null;
  if (!produto && !instituicao) return null; // "investi 50" sozinho: onde?
  // "CDB 130%" = 130% do CDI.
  if (taxa && /%$/.test(taxa) && produto && ATRELADO_AO_CDI.includes(produto)) taxa = `${taxa} do CDI`;

  return { tipo: 'investimento', produto: produto ?? 'Investimento', instituicao, taxa, valor, date };
}

/**
 * Interpreta a frase falada. `null` = não entendi — a tela cai no modo
 * manual em vez de criar algo errado.
 */
export function interpretar(falado: string): Intencao | null {
  const texto = limpar(falado);
  if (!texto) return null;

  const remocao = interpretarRemocao(texto, falado);
  if (remocao) return remocao;

  const gatilho = GATILHOS.find((g) => g.re.test(texto));
  // Nenhum gatilho no começo: tenta achar dinheiro na frase inteira antes de
  // desistir. Vem DEPOIS dos gatilhos de propósito — tudo que já era entendido
  // continua sendo entendido do mesmo jeito.
  if (!gatilho) return interpretarDinheiro(texto, falado);

  const semGatilho = texto.replace(gatilho.re, ' ').trim();

  switch (gatilho.tipo) {
    case 'gasto': {
      // As parcelas saem do texto COMPLETO, não do que sobrou depois do
      // gatilho: quando a frase começa em "primeira parcela", o próprio
      // gatilho é essa palavra, e removê-lo antes apagava a informação.
      const { parcelas, resto: semParcelas } = extrairParcelas(texto);
      // Sai só o verbo — "gasto", "paguei". O qualificador ("fixo", "mensal")
      // fica no texto de propósito: é dele que sai a marcação de gasto fixo
      // logo abaixo, e removê-lo junto com o verbo apagaria a informação antes
      // de ela ser lida.
      // A data sai antes do valor — o "25" de "dia 25/09" não é dinheiro.
      const { date, resto: semData } = extrairDataPassada(semParcelas);
      const semVerbo = semData
        .trim()
        .replace(/^(gastei|paguei|comprei|adicionar gasto|novo gasto|lancar gasto|gasto|despesa)\b/, ' ')
        .trim();
      const { valor, resto } = extrairValor(semVerbo);
      if (valor === null) return null; // gasto sem valor não é gasto
      const fixo = /\b(fixo|todo mes|mensal|assinatura)\b/.test(resto);

      // A data dita ("hoje", "ontem"…) vira a data do gasto e sai do nome —
      // "gastei 12 de gasolina hoje" dava um gasto chamado "Gasolina hoje".
      const limpo = arrumar(
        resto.replace(/\b(fixo|todo mes|mensal|hoje|ontem|anteontem|amanha)\b/g, ''),
      );
      // "dois guarda-chuvas" vira "2x Guarda-chuva", em vez de repetir a frase
      const { qtd, resto: semQtd } = extrairQuantidade(limpo.toLowerCase());
      const nome = arrumar(qtd ? semQtd.split(' ').map(singular).join(' ') : limpo);

      return {
        tipo: 'gasto',
        desc: nome ? (qtd ? `${qtd}x ${nome}` : comoFoiDito(nome, falado)) : 'Gasto',
        valor,
        fixo,
        date,
        ...(parcelas ? { parcelas } : {}),
      };
    }
    case 'entrada': {
      const { date, resto: semData } = extrairDataPassada(semGatilho);
      const { valor, resto } = extrairValor(semData.trim(), '§');
      if (valor === null) return null;
      const desc = nomeEmVolta(resto, '§', falado);
      return { tipo: 'entrada', desc: desc || 'Entrada', valor, date };
    }
    case 'evento': {
      const { date, resto } = extrairData(semGatilho);
      const { time, resto: semHora } = extrairHora(resto);
      // Quando o gatilho é um SUBSTANTIVO ("reunião", "compromisso"), ele é o
      // próprio título. "Reunião amanhã às 14" tirava o gatilho, a data e a
      // hora, não sobrava nada — e virava "não entendi" uma frase perfeita.
      const dito = (texto.match(gatilho.re)?.[0] ?? '').trim();
      const substantivo = ['reuniao', 'compromisso', 'evento'].includes(dito);
      const titulo = arrumar(semHora) || (substantivo ? arrumar(dito) : '');
      if (!titulo) return null;
      return { tipo: 'evento', titulo: comoFoiDito(titulo, falado), date: date ?? todayISO(), time };
    }
    case 'nota': {
      const titulo = arrumar(semGatilho);
      return titulo ? { tipo: 'nota', titulo: comoFoiDito(titulo, falado) } : null;
    }
    case 'tarefa': {
      const { date, resto } = extrairData(semGatilho);
      const { categoria, resto: semCat } = extrairCategoria(resto);
      const titulo = arrumar(semCat);
      return titulo ? { tipo: 'tarefa', titulo: comoFoiDito(titulo, falado), categoria, dueDate: date } : null;
    }
    case 'investimento':
      return interpretarInvestimento(semGatilho);
    case 'remover':
      return null; // remoção é resolvida antes dos gatilhos
  }
}

/** Frase de confirmação pra mostrar antes de gravar. */
/** A data na confirmação, só quando NÃO é hoje — hoje é o esperado. */
function quando(date: string | null | undefined): string {
  if (!date || date === todayISO()) return '';
  if (date === addDays(todayISO(), -1)) return ' · ontem';
  if (date === addDays(todayISO(), 1)) return ' · amanhã';
  return ` · ${date.split('-').reverse().slice(0, 2).join('/')}`;
}

const NOME_DO_ALVO: Record<AlvoDeRemocao, string> = {
  gasto: 'gasto',
  entrada: 'entrada',
  tarefa: 'tarefa',
  nota: 'nota',
  compromisso: 'compromisso',
};

export function descrever(i: Intencao): string {
  switch (i.tipo) {
    case 'remover': {
      const oque = i.alvo ? NOME_DO_ALVO[i.alvo] : 'lançamento';
      const busca = i.busca ? ` "${i.busca}"` : '';
      const valor = i.valor !== null ? ` de R$ ${i.valor.toFixed(2)}` : '';
      return `Tirar ${oque}${busca}${valor}`;
    }
    case 'tarefa':
      return `Tarefa "${i.titulo}"${i.dueDate ? ` para ${i.dueDate.split('-').reverse().slice(0, 2).join('/')}` : ''}`;
    case 'gasto': {
      if (i.parcelas) {
        const { total, atual, periodo } = i.parcelas;
        const quantas = total - atual + 1;
        const cadencia = periodo === 'mensal' ? 'mensais' : periodo === 'quinzenal' ? 'quinzenais' : 'semanais';
        // Diz o total, porque é o número que assusta e que a pessoa precisa
        // ver ANTES de confirmar: "4 de 155,69" é R$ 622,76 de compromisso.
        return (
          `${i.desc}: ${quantas} parcelas ${cadencia} de R$ ${i.valor.toFixed(2)}` +
          ` (R$ ${(i.valor * quantas).toFixed(2)} no total)`
        );
      }
      return `Gasto de R$ ${i.valor.toFixed(2)} — ${i.desc}${i.fixo ? ' (todo mês)' : ''}${quando(i.date)}`;
    }
    case 'entrada':
      return `Entrada de R$ ${i.valor.toFixed(2)} — ${i.desc}${quando(i.date)}`;
    case 'investimento':
      return `Investimento de R$ ${i.valor.toFixed(2)} — ${i.produto}${i.taxa ? ` ${i.taxa}` : ''}${
        i.instituicao ? ` · ${i.instituicao}` : ''
      }${quando(i.date)}`;
    case 'nota':
      return `Nota "${i.titulo}"`;
    case 'evento': {
      const dia = i.date.split('-').reverse().slice(0, 2).join('/');
      return `Compromisso "${i.titulo}" em ${dia}${i.time ? ` às ${i.time}` : ''}`;
    }
  }
}

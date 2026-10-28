import { TASK_CATEGORIES, type TaskCategory } from '../data/types';
import { addDays, todayISO } from './date';
import { porExtenso } from './extenso';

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
    // Pontuação vira espaço ("gastei... acho que foi cinquenta..."), MENOS a
    // que faz parte de número, hora ou data: "1.200,50", "14:30", "25/09".
    .replace(/(\d)([.,:])(?=\d)/g, (_, d: string, sep: string) => d + ({ '.': '\u0001', ',': '\u0002', ':': '\u0003' } as Record<string, string>)[sep])
    .replace(/[.,:;!?…"“”()]/g, ' ')
    .replace(/\u0001/g, '.')
    .replace(/\u0002/g, ',')
    .replace(/\u0003/g, ':')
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

  // "iFood", "iPhone": quem já tem maiúscula no meio fica como foi dito.
  if (/^[a-z]+[A-Z]/.test(restaurado)) return restaurado;
  return restaurado.charAt(0).toUpperCase() + restaurado.slice(1);
}

// --------------------------------------------------------------------- datas
const DIAS_SEMANA: Record<string, number> = {
  domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6,
};

/** Acha uma referência de data (olhando PRA FRENTE) e devolve a data + a frase sem ela. */
function extrairData(texto: string): { date: string | null; resto: string } {
  const hoje = todayISO();

  const simples: [RegExp, string][] = [
    [/\b(depois de amanha)\b/, addDays(hoje, 2)],
    [/\b(hoje|agora)\b/, hoje],
    [/\b(amanha)\b/, addDays(hoje, 1)],
    [/\b(semana que vem|proxima semana)\b/, addDays(hoje, 7)],
  ];
  for (const [re, date] of simples) {
    if (re.test(texto)) return { date, resto: texto.replace(re, ' ') };
  }

  // "mês que vem": o mesmo dia no mês seguinte (ou o último, se não existir).
  if (/\b(?:no\s+)?(mes que vem|proximo mes)\b/.test(texto)) {
    const [a, m, d] = hoje.split('-').map(Number);
    const ultimoDia = new Date(a, m + 1, 0).getDate();
    const alvo = new Date(a, m, Math.min(d, ultimoDia));
    return { date: iso(alvo), resto: texto.replace(/\b(?:no\s+)?(mes que vem|proximo mes)\b/, ' ') };
  }

  // "20/10", "dia 20/10/2027": o próximo (se já passou este ano, o do ano que vem).
  const dm = texto.match(/\b(?:(?:no|em)\s+)?(?:dia\s+)?(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{4}|\d{2}))?\b/);
  if (dm) {
    const agora = new Date();
    let ano = dm[3] ? Number(dm[3]) + (dm[3].length === 2 ? 2000 : 0) : agora.getFullYear();
    let data = dataValida(ano, Number(dm[2]) - 1, Number(dm[1]));
    if (data && !dm[3] && data < hoje) data = dataValida(++ano, Number(dm[2]) - 1, Number(dm[1]));
    if (data) return { date: data, resto: texto.replace(dm[0], ' ') };
  }

  // "na sexta", "na próxima sexta", "sexta feira" -> próxima ocorrência desse dia
  const dia = texto.match(/\b(?:(?:na|no)\s+)?(?:(?:proxima|proximo)\s+)?(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:\s*-?\s*feira)?\b/);
  if (dia) {
    const alvo = DIAS_SEMANA[dia[1]];
    const atual = new Date().getDay();
    const delta = (alvo - atual + 7) % 7 || 7; // sempre a PRÓXIMA
    return { date: addDays(hoje, delta), resto: texto.replace(dia[0], ' ') };
  }

  // "dia 20"
  const diaMes = texto.match(/\b(?:(?:no|em)\s+)?dia (\d{1,2})\b/);
  if (diaMes) {
    const d = Number(diaMes[1]);
    const agora = new Date();
    // se o dia já passou neste mês, entende como o mês que vem
    const mes = d < agora.getDate() ? agora.getMonth() + 1 : agora.getMonth();
    const data = new Date(agora.getFullYear(), mes, d);
    return { date: iso(data), resto: texto.replace(diaMes[0], ' ') };
  }

  return { date: null, resto: texto };
}

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const HORA_POR_EXTENSO: Record<string, number> = {
  uma: 1, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12,
};

/**
 * O horário: "às 14h", "14:30", "às 8h30", "8 e meia", "às 8", "ao meio-dia",
 * "às duas da tarde", "às 7 da noite". "De manhã"/"à tarde" sem número não
 * dão horário (só saem do título).
 */
function extrairHora(texto: string): { time: string | null; resto: string } {
  let t = texto.replace(/\bas (uma|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze)\b/, (_, p: string) => `as ${HORA_POR_EXTENSO[p]}`);
  const pronto = (h: number, m: number, trecho: string) => ({
    time: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
    resto: t.replace(trecho, ' '),
  });

  const meio = t.match(/\b(?:ao\s+|as\s+)?meio[\s-]?dia\b/);
  if (meio) return pronto(12, 0, meio[0]);
  const noite = t.match(/\b(?:a\s+)?meia[\s-]?noite\b/);
  if (noite) return pronto(0, 0, noite[0]);

  const m = t.match(
    /\b(?:as\s+)?(\d{1,2})(?:(?::|h)(\d{2})|\s+e\s+meia)?(?:\s*(?:h\b|horas?\b|hrs?\b))?(?:\s+(?:da|de)\s+(manha|tarde|noite))?/,
  );
  if (m) {
    const dito = m[0];
    const temMarca = /:|h|hora|^as |e meia| da | de /.test(dito);
    let h = Number(m[1]);
    const min = m[2] ? Number(m[2]) : /e meia/.test(dito) ? 30 : 0;
    if (temMarca && h <= 23 && min <= 59) {
      if ((m[3] === 'tarde' || m[3] === 'noite') && h < 12) h += 12;
      // "às 3", "3:30", "3 e meia" sem "da manhã" (dono, 10/10: dentista às
      // 3:30 virava 03:30): de 1 a 6, ninguém marca compromisso de madrugada.
      else if (!m[3] && h >= 1 && h <= 6) h += 12;
      return pronto(h, min, dito);
    }
  }
  // Período sem número: sai do título, não vira horário.
  t = t.replace(/\b(?:de|pela|a)\s+(manha|tarde|noite)\b/, ' ');
  return { time: null, resto: t };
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
  // de até 3 dígitos, aceitava parar no meio do número). A preposição ("por",
  // "a") só conta como palavra inteira — antes o "a" de "custa 100" era lido
  // como preposição e comia a letra da palavra.
  const NUM =
    /(^|\s)((?:(?:por|a|deu|paguei|custou|saiu|ficou|foi|foram)\s+)?(?:r\$\s?)?)(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?(?!\d)|\d+(?:[.,]\d{1,2})?(?!\d))(\s*mil\b)?\s*(reais|real|contos?|pila)?/g;

  // "me deu 40" é ganho: o "deu" ali não é o "deu 80" do preço. Colado com
  // um marcador pra regra acima não ver um "deu" solto.
  const original = texto;
  texto = texto.replace(/\bme deu\b/g, 'me\u0005deu');
  const achados = [...texto.matchAll(NUM)].map((m) => ({
    texto: m[0].slice(m[1].length),
    numero: m[3],
    mil: !!m[4],
    aposPreposicao: /^(por|a)\s/.test(m[2]),
    aposVerbo: /^[a-z]{3,}\s/.test(m[2]) && !/^(por|a)\s/.test(m[2]),
    comMoeda: !!m[5] || !!m[4] || /r\$/.test(m[2]),
  }));
  if (achados.length === 0) return { valor: null, resto: original };

  // "gastei 30 em 3 cervejas": 30 é o preço (vem colado no verbo) e 3 é a
  // quantidade. Já em "12 ovos por 15", o "por" manda e o preço é 15; em
  // "peguei 3 camisetas e deu 150", o "deu"; e em "comprei 2 e deu 50
  // reais", quem diz "reais" é o preço.
  const comecaComNumero = /^\s*\d/.test(texto);

  const escolhido =
    achados.find((a) => a.aposPreposicao) ??
    achados.find((a) => a.aposVerbo) ??
    achados.find((a) => a.comMoeda) ??
    (comecaComNumero ? achados[0] : undefined) ??
    achados[achados.length - 1];

  // "1.200,50" -> 1200.50   |   "50,90" -> 50.90   |   "50.90" -> 50.90
  let bruto = escolhido.numero;
  if (bruto.includes(',')) bruto = bruto.replace(/\./g, '').replace(',', '.');
  // "1.000" / "12.500": ponto de milhar (3 dígitos depois), não decimal.
  else if (/^\d{1,3}(\.\d{3})+$/.test(bruto)) bruto = bruto.replace(/\./g, '');
  // "2 mil", "1,5 mil"
  const valor = Math.round(parseFloat(bruto) * (escolhido.mil ? 1000 : 1) * 100) / 100;
  if (!Number.isFinite(valor) || valor <= 0) return { valor: null, resto: original };

  return { valor, resto: texto.replace(escolhido.texto, marca).replace(/\u0005/g, ' ') };
}

// A categoria é só uma DICA: a palavra CONTINUA no título. Antes eu removia,
// e "entregar o trabalho da faculdade" virava "entregar o da faculdade" —
// "trabalho" ali é substantivo do título, não rótulo.
function extrairCategoria(texto: string): { categoria: TaskCategory; resto: string } {
  const apelidos: Record<TaskCategory, RegExp> = {
    trabalho: /\b(trabalho|servico|job|empresa|escritorio|cliente|chefe|expediente)\b/,
    faculdade: /\b(faculdade|facul|aula|aulas|estud\w*|universidade|prova|provas|atividade|trabalho da faculdade|tcc|materia|matematica|calculo)\b/,
    academia: /\b(academia|trein\w*|gym|musculacao|peito|perna|pernas|costas|biceps|triceps)\b/,
    pessoal: /\b(pessoal)\b/,
  };
  // Faculdade antes de trabalho: "o trabalho da faculdade" é da faculdade.
  const ordem: TaskCategory[] = ['faculdade', 'trabalho', 'academia', 'pessoal'];
  for (const cat of ordem.filter((c) => TASK_CATEGORIES.includes(c))) {
    const re = apelidos[cat];
    if (re.test(texto)) return { categoria: cat, resto: texto };
  }
  return { categoria: 'pessoal', resto: texto };
}

// Preposição e artigo sobram nas duas pontas depois que a data e o valor saem:
// "gastei 50 no mercado" deixa "no mercado", e "adicionar gasto de 99 na
// academia" deixa "de na academia". Limpa até parar de mudar.
// qualquer palavra, e "academia" viraria "cademia".
const INICIO = /^(de|do|da|dos|das|com|no|na|nos|nas|em|para|pra|pro|por|pelo|pela|o|a|os|as|um|uma)\b\s*/;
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
  let resto = texto.replace(/\bsem juros\b/g, ' ');

  let periodo: Parcelamento['periodo'] = 'mensal';
  if (/\bquinzena(l|is)?\b/.test(resto)) periodo = 'quinzenal';
  else if (/\bsemana(l|is)?\b/.test(resto)) periodo = 'semanal';
  const semPeriodo = (r: string) =>
    r.replace(/\b(quinzena(l|is)?|semana(l|is)?|mensa(l|is)|(uma\s+)?por mes|ao mes)\b/g, ' ');

  const achou = (total: number, atual: number, trecho: string) => ({
    parcelas: { total, atual, periodo },
    resto: semPeriodo(resto.replace(trecho, ' ')).replace(/\b(parcelado|parcelada|dividi|dividido)\b/g, ' '),
  });

  // "parcela 2 de 6": o número da vez vem DEPOIS da palavra.
  let m = resto.match(/\bparcela\s+(\d+)\s+de\s+(\d+)\b/);
  if (m) {
    const atual = Number(m[1]);
    const total = Number(m[2]);
    if (total >= 2 && atual >= 1 && atual <= total) return achou(total, atual, m[0]);
  }

  // "4 parcelas", "em 4 parcelas semanais": a CONTAGEM vem antes.
  m = resto.match(/\b(?:em\s+)?(\d+)\s+parcelas\b/);
  if (m && Number(m[1]) >= 2) return achou(Number(m[1]), 1, m[0]);

  // "primeira parcela de 4": o ordinal vem ANTES.
  m = resto.match(/\b([a-zç]+|\d+)[ªaº°]?\s+parcela\s*(?:de|em)?\s*(\d+)?\b/);
  if (m) {
    const atual = numeroDe(m[1]) ?? 1;
    const total = m[2] ? Number(m[2]) : atual;
    if (total >= 2 && atual >= 1 && atual <= total) return achou(total, atual, m[0]);
  }

  // "parcelado em 10", "parcelado em 10x" (sem ordinal antes)
  m = resto.match(/\bparcela(?:do|da|s)?\s*(?:de|em)\s*(\d+)\s*(?:x\b|vezes\b)?/);
  if (m && Number(m[1]) >= 2) return achou(Number(m[1]), 1, m[0]);

  // "4x", "4 vezes", "em 3 vezes"
  m = resto.match(/\b(?:em\s+)?(\d+)\s*(?:x|vezes)\b/);
  if (m && Number(m[1]) >= 2) return achou(Number(m[1]), 1, m[0]);

  return { parcelas: null, resto: texto };
}

/** Separa a quantidade do começo da descrição ("2 guarda-chuvas", "4 latas de energético"). */
function extrairQuantidade(texto: string): { qtd: number | null; resto: string } {
  const m = texto.match(/^(\d{1,3})\s+(.+)$/);
  if (!m) return { qtd: null, resto: texto };
  const qtd = Number(m[1]);
  // "1x alguma coisa" não agrega nada, então só conta de 2 pra cima
  if (!qtd || qtd < 2) return { qtd: null, resto: m[2] };
  // A embalagem não é o produto: "4 latas de energético" = 4x Energético.
  const resto = m[2].replace(/^(latas?|latinhas?|caixas?|pacotes?|garrafas?|unidades?|potes?|sacos?|kits?)\s+de\s+/, '');
  return { qtd, resto };
}

/** Plural simples, pra "2x guarda-chuvas" virar "2x guarda-chuva". */
function singular(palavra: string): string {
  if (/oes$/.test(palavra)) return palavra.replace(/oes$/, 'ao');
  if (/aes$/.test(palavra)) return palavra.replace(/aes$/, 'ao');
  if (/ns$/.test(palavra)) return palavra.replace(/ns$/, 'm');
  // "tênis", "lápis", "ônibus" são iguais no singular.
  if (/(is|us)$/.test(palavra)) return palavra;
  if (/[^s]s$/.test(palavra) && palavra.length > 3) return palavra.slice(0, -1);
  return palavra;
}

/** "pao" → "pão": a forma com til que o singular perdeu no caminho. */
const comTil = (palavra: string) => palavra.replace(/ao$/, 'ão');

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
  // Nota primeiro: "anotar que gastei 50" é uma NOTA (o comando que abre manda).
  { tipo: 'nota', re: /^(nova nota|anotar|anota|nota|escrever)\b/ },
  // Investimento ANTES de dinheiro: "investimento de 1414,38 em CDB 130%" caía
  // no "achar dinheiro na frase" e virava GASTO de R$ 130. "Coloquei" só é
  // investimento com produto ou banco na frase ("coloquei 50 de gasolina" não).
  { tipo: 'investimento', re: /^(novo investimento|fiz um investimento|investimento|investi|investir|apliquei|aplicar|aplica|aplicacao|coloquei)\b/ },
  // "primeira parcela de 4 de 155,69 no capacete" e "4x de 120 no tênis" não
  // começam com verbo nenhum — quem fala de parcela já está falando de gasto.
  // "gasto" pode vir qualificado antes do valor — "gasto fixo de 90",
  // "despesa de 90", "nova despesa de 90".
  {
    tipo: 'gasto',
    re: /^(gastei|paguei|pagui|comprei|peguei|levei|dividi|assinei|gasto|despesa|nova despesa|adicionar gasto|novo gasto|lancar gasto|[a-zç]+[ªaº°]?\s*parcela|parcela|parcelado|\d+\s*(?:x|vezes|parcelas)\b)/,
  },
  { tipo: 'entrada', re: /^(recebi|entrada de|ganhei|adicionar entrada|nova entrada|caiu)\b/ },
  // "adicionar compromisso X" (dono, 10/10) virava TAREFA: o "adicionar" da
  // tarefa vinha antes. Com o substantivo logo depois, é compromisso.
  { tipo: 'evento', re: /^((?:adicionar|novo|nova|criar|marcar|agendar)\s+(?:um\s+|uma\s+|o\s+|a\s+|na\s+|no\s+)?(?:compromisso|evento|reuniao|consulta|agenda)|agendar|marcar|compromisso|evento|reuniao)\b/ },
  { tipo: 'tarefa', re: /^(adicionar tarefa|nova tarefa|tarefa|adicionar|lembrar de|lembrar da|lembrar do|lembrar|preciso de|preciso|tenho que)\b/ },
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
  let busca = arrumar(
    semValor.replace(/\b(o|a|os|as|aquele|aquela|meu|minha|meus|minhas|ultimo|ultima|reais|real|sobre|com)\b/g, ' '),
  );
  // "cancelar minha reunião": a própria palavra é o nome do compromisso.
  if (!busca && alvo === 'compromisso' && /\breuni(ao|oes)\b/.test(texto)) busca = 'Reunião';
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

const SINAL_DE_MOEDA = /(r\$|\breais\b|\breal\b|\bcontos?\b|\bpila\b|\bpor mes\b|\bao mes\b|\btodo mes\b|\btodos os meses\b|\bassinatura\b|\bassinei\b|\bmensalidade\b|\bmensalmente\b)/;

const VERBO_DE_GANHO =
  /\b(recebi|recebo|receber|ganhei|ganho|ganhar|me deu|me deram|me pagou|me pagaram|me mandou|me mandaram|me transferiu|me transferiram|me passou|me passaram|me devolveu|caiu|entrou|rendeu|vendi|vendemos|reembolso|depositou|depositaram|depositado)\b/g;

// "deu" é gasto ("deu 23 o lanche"), mas "me deu" é ganho. Por isso os verbos
// de gasto são procurados DEPOIS de tirar os de ganho da frase — senão "minha
// avó me deu 40" viraria gasto pelo "deu".
const VERBO_DE_GASTO =
  /\b(gastei|gasto|gastar|gastando|paguei|pagui|pago|pagar|pagando|comprei|compro|comprar|comprando|custou|custa|custar|ficou|saiu|sai|deu|coloquei|abasteci|conserto|despesa|peguei|levei|assinei|dividi)\b/;

const FIXO = /\b(fixo|fixa|todo mes|todos os meses|mensal|mensalmente|mensalidade|assinatura|assinei|por mes|ao mes)\b/;

// Vontade não é plano: "quero comprar", "queria investir", "vou investir" não
// lançam nada. Já "vou gastar 100 no mercado amanhã" LANÇA — o dono planeja
// gastos assim (voltou atrás na decisão de 01/10/2026).
const FUTURO =
  /\b(quero|queria)\s+(gastar|pagar|comprar|receber|ganhar|investir|aplicar|vender|depositar|transferir|colocar)\b|\b(vou|vamos|vai|pretendo|irei)\s+(investir|aplicar|colocar)\b/;

/** Gasto planejado: a data dita olha PRA FRENTE ("vou pagar 100 sexta"). */
const PLANEJADO = /\b(vou|vamos|vai|pretendo|irei)\s+(gastar|pagar|comprar|receber|ganhar|vender)\b/;

// O que é contexto e não é o nome do lançamento. A ordem importa: as
// expressões de várias palavras saem antes das de uma, senão "me deu" perderia
// o "me" e sobraria um "deu" solto.
const RUIDO = [
  'todos os meses', 'todo mes', 'por mes', 'ao mes', 'vou receber', 'vou ganhar',
  'vou gastar', 'vou pagar', 'vou comprar', 'me deram', 'me pagaram', 'me mandaram',
  'me transferiram', 'me passaram', 'me deu', 'me pagou', 'me mandou', 'me transferiu', 'me passou',
  'me devolveu', 'ficou em', 'saiu por', 'tem um', 'tem uma', 'tenho um', 'tenho uma', 'teve um',
  'teve uma', 'tive um', 'tive uma', 'foi de', 'deu problema', 'no valor de', 'no valor', 'sem juros',
  'nova entrada', 'entrada de', 'entrada',
  'na minha conta', 'na conta', 'para ajudar', 'pra ajudar', 'de volta', 'o dinheiro da',
  'o dinheiro do', 'a compra', 'um negocio', 'uma coisa', 'umas coisas', 'acho que foi', 'acho que',
  'acabei de', 'essa semana', 'esta semana', 'nessa semana', 'nova despesa', 'novo gasto',
  'uma despesa', 'um gasto', 'uma assinatura', 'a assinatura',
  'hoje', 'ontem', 'anteontem', 'amanha', 'agora', 'eu', 'vou', 'vai', 'ia', 'fui', 'tipo',
  'gastei', 'gasto', 'gastar', 'gastando', 'paguei', 'pagui', 'pago', 'pagar', 'pagando',
  'comprei', 'compro', 'comprar', 'comprando', 'custou', 'custa', 'custar', 'ficou',
  'saiu', 'sai', 'deu', 'veio', 'vieram', 'coloquei', 'abasteci', 'peguei', 'levei', 'foram', 'foi',
  'recebi', 'recebo', 'receber', 'ganhei', 'ganho', 'ganhar', 'caiu', 'entrou',
  'rendeu', 'vendi', 'vendo', 'vendemos', 'depositou', 'depositaram', 'depositado', 'assinei', 'dividi',
  'fixo', 'fixa', 'mensal', 'mensalmente', 'mensalidade', 'despesa', 'assinatura', 'parcelado',
  // o porquê, não o quê: "o sapato QUEBROU" explica, não nomeia
  'quebrou', 'quebrei', 'estragou', 'furou',
  'r$', 'reais', 'real', 'contos', 'conto', 'pila',
];

/** Tira o ruído por palavra inteira — sem expressão regular montada em texto. */
// Nomes que contêm uma palavra de ruído ("Mercado PAGO", "PAGA Menos"):
// protegidos antes da limpeza, devolvidos depois.
const NOMES_PROTEGIDOS: [string, string][] = [
  ['mercado pago', 'mercado\u0004pago'],
  ['pague menos', 'pague\u0004menos'],
];

function semRuido(trecho: string): string {
  let t = ` ${trecho.replace(/\s+/g, ' ').trim()} `;
  for (const [nome, guardado] of NOMES_PROTEGIDOS) t = t.split(nome).join(guardado);
  let antes = '';
  while (t !== antes) {
    antes = t;
    for (const r of RUIDO) t = t.split(` ${r} `).join(' ');
    // "a academia é 120": o "é" (já sem acento) sobra no fim do trecho que
    // vem antes do valor. Só no FIM, porque no meio ele pode ser "arroz e
    // feijão".
    if (t.endsWith(' e ')) t = t.slice(0, -2);
  }
  return arrumar(t.replace(/\u0004/g, ' '));
}

// Serviço genérico: sozinho não diz nada ("conserto"), então ganha o objeto
// que veio antes na frase — "meu sapato quebrou, ficou em 30 o conserto" vira
// "Conserto de sapato".
const SERVICOS = new Set([
  'conserto', 'consulta', 'manutencao', 'reparo', 'corte', 'lavagem', 'frete',
  'taxa', 'revisao', 'troca', 'instalacao', 'reforma', 'limpeza',
]);

const POSSESSIVO = /^(meu|minha|meus|minhas|o|a|os|as)\s+/;

// "Minha avó me deu 40": o possessivo é parte do nome (quem deu). Nos outros
// casos ("meu aluguel", "vendi meu monitor") ele sai.
const PESSOA =
  /^(meu|minha|meus|minhas)\s+(avo|avos|pai|mae|pais|irmao|irma|tio|tia|primo|prima|namorad[oa]|espos[oa]|marido|mulher|chefe|amig[oa]s?|filh[oa]s?|sogr[oa]|cunhad[oa]|padrinho|madrinha|empresa|patrao|cliente|vo|vovo)\b/;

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

  // "essa semana" não diz o dia: sai da frase e fica hoje.
  texto = texto.replace(/\b(?:n?essa|n?esta)\s+semana\b/, ' ');
  const relativos: [RegExp, number][] = [
    [/\b(?:na\s+)?semana passada\b/, -7],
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
  const semPreposicao = resto.replace(/\b(de|em|por|a|no|na|com)\s*§/, marca);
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
    nome = (depois || antes).toLowerCase();
  }
  nome = nome.trim();
  if (!PESSOA.test(nome)) nome = nome.replace(/^(meu|minha|meus|minhas)\s+/, '');
  nome = arrumar(nome).toLowerCase();
  // Só um número (a quantidade sem nome): não é nome.
  if (/^\d+$/.test(nome)) return '';

  // "2 guarda-chuvas" vira "2x Guarda-chuva"; "4 latas de energético", "4x Energético".
  const { qtd, resto: coisa } = extrairQuantidade(nome);
  if (qtd) {
    const singulares = coisa.split(' ').map((p) => comTil(singular(p)));
    const dito = comoFoiDito(singulares.join(' '), falado);
    return `${qtd}x ${dito.charAt(0).toUpperCase()}${dito.slice(1)}`;
  }
  return coisa ? comoFoiDito(coisa, falado) : '';
}

/**
 * Duas operações de dinheiro na mesma frase ("paguei 50 e recebi 20 de troco",
 * "100 no mercado, 50 na farmácia"). Decisão do dono: uma operação por frase —
 * nessas o app responde "não entendi" em vez de lançar só metade.
 */
function variasOperacoes(texto: string): boolean {
  const gasto = /\b(gastei|paguei|comprei|peguei|levei)\b/.test(texto);
  const ganho = /\b(recebi|ganhei|vendi|me deu|me pagou|me transferiu|de volta|troco)\b/.test(texto);
  const investiu = /\b(investi|apliquei)\b/.test(texto);
  return [gasto, ganho, investiu].filter(Boolean).length >= 2;
}

/** Dois valores, cada um com o seu lugar: "100 no mercado, 50 na farmácia". */
const variosValores = (texto: string) =>
  /\d[\d.,]*\s+(?:reais\s+)?(?:no|na|em)\s+[a-z]\S*(?:\s+[a-z]\S*)?\s+(?:e\s+)?\d[\d.,]*(?!\s*%)(?:\s|$)/.test(texto);

/**
 * Gasto e entrada, com ou sem verbo no começo — um caminho só pra tudo que é
 * dinheiro: número por extenso, "1k", hesitação ("uns", "tipo"), correção
 * ("50, não, 55"), data dita, parcelas, fixo, e o nome do lançamento.
 * `dica` é o que o gatilho já disse (gasto/entrada); sem ela, a frase precisa
 * de um sinal claro de dinheiro, pra "reunião às 14" não virar lançamento.
 */
function lerDinheiro(frase: string, falado: string, dica: 'gasto' | 'entrada' | null): Intencao | null {
  if (FUTURO.test(frase)) return null;
  if (variasOperacoes(frase)) return null;

  let texto = porExtenso(frase)
    // "1k", "1,5k"
    .replace(/(\d+(?:[.,]\d+)?)\s*k\b/g, (_, n: string) => String(Math.round(parseFloat(n.replace(',', '.')) * 1000)))
    // Correção no meio da fala: "cinquenta reais, não, foram cinquenta e cinco".
    .replace(/\b\d[\d.,]*\s*(?:reais|real|contos?)?\s+(?:nao|alias|quer dizer|na verdade)\s+(?:foram|foi|era|e|sao)?\s*(?=\d)/, '')
    // Hesitação: "uns 30", "tipo 100", "cerca de 50".
    .replace(/\b(uns|umas|cerca de|mais ou menos|aproximadamente|por volta de|tipo)\s+(?=(?:r\$\s?)?\d)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // A data sai primeiro: o número dela não pode virar valor. Lançamento olha
  // pra trás ("sexta" = a última); gasto planejado, pra frente.
  const { date, resto: semData } = PLANEJADO.test(texto) ? extrairData(texto) : extrairDataPassada(texto);
  texto = semData;
  if (variosValores(texto)) return null;

  const ganho = new RegExp(VERBO_DE_GANHO.source).test(texto);
  const gastoVerbo = VERBO_DE_GASTO.test(texto.replace(VERBO_DE_GANHO, ' '));
  const tipo: 'gasto' | 'entrada' = dica ?? (ganho && !gastoVerbo ? 'entrada' : 'gasto');

  const { parcelas, resto: semParcelas } = tipo === 'gasto' ? extrairParcelas(texto) : { parcelas: null, resto: texto };
  const fixo = !parcelas && tipo === 'gasto' && FIXO.test(texto);
  texto = semParcelas.replace(/\s+/g, ' ').trim();

  if (!/\d/.test(texto)) return null;
  // Sem gatilho, só é dinheiro com sinal claro: moeda, verbo, parcela, fixo,
  // ou "<quantidade> <coisa> por <valor>".
  if (!dica && !(SINAL_DE_MOEDA.test(texto) || ganho || gastoVerbo || parcelas || fixo || /\bpor\s+\d/.test(texto))) {
    return null;
  }

  const MARCA = '§';
  // O verbo do gatilho sai antes do valor: em "gastei 30 em 3 cervejas", o
  // número colado no verbo é o preço (e o 3, a quantidade).
  if (dica) {
    texto = texto
      .replace(/^(gastei|paguei|pagui|comprei|peguei|levei|dividi|assinei|nova despesa|novo gasto|adicionar gasto|lancar gasto|gasto|despesa|recebi|entrada de|ganhei|adicionar entrada|nova entrada|caiu)\b/, ' ')
      .trim();
  }
  const { valor, resto } = extrairValor(texto, MARCA);
  if (valor === null) return null;
  let desc = nomeEmVolta(resto, MARCA, falado);

  if (tipo === 'entrada') {
    if (/\bsalario\b/.test(frase)) desc = 'Salário';
    else if (!desc && /\brend(eu|imento)\b/.test(frase)) desc = 'Rendimento';
    return { tipo: 'entrada', desc: desc || 'Entrada', valor, date };
  }
  return {
    tipo: 'gasto',
    desc: desc || 'Gasto',
    valor,
    fixo,
    date,
    ...(parcelas ? { parcelas } : {}),
  };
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
  if (variasOperacoes(texto)) return null;
  const { date, resto: semData } = extrairDataPassada(porExtenso(texto));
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

/** A nota guarda o texto COMO FOI DITO: acento, pontuação, maiúsculas. */
function nota(falado: string): Intencao | null {
  let t = falado
    .trim()
    .replace(/^(nova nota|anotar|anota|nota|escrever)(?=[\s:–-]|$)\s*[:–-]?\s*/i, '')
    .replace(/^que\s+/i, '')
    .trim();
  // Aspas em volta de tudo: "reunião cancelada".
  t = t.replace(/^["“'](.*)["”']$/, '$1').trim();
  return t ? { tipo: 'nota', titulo: t.charAt(0).toUpperCase() + t.slice(1) } : null;
}

function compromisso(resto: string, dito: string, falado: string): Intencao | null {
  const { date, resto: semData } = extrairData(resto);
  const { time, resto: semHora } = extrairHora(semData);
  // Quando o gatilho é um SUBSTANTIVO ("reunião", "compromisso"), ele é o
  // próprio título. "Reunião amanhã às 14" tirava o gatilho, a data e a
  // hora, não sobrava nada — e virava "não entendi" uma frase perfeita.
  // "reunião com o chefe amanhã" continua "Reunião com o chefe".
  // "adicionar compromisso", "agendar reunião": vale a ÚLTIMA palavra do
  // gatilho. Reunião e consulta ficam no título; compromisso/evento, não.
  const nome = dito.split(/\s+/).pop() ?? '';
  const substantivo = ['reuniao', 'compromisso', 'evento', 'consulta', 'agenda'].includes(nome);
  const ficaNoTitulo = nome === 'reuniao' || nome === 'consulta';
  const titulo = arrumar(substantivo && ficaNoTitulo ? `${nome} ${semHora}` : semHora) || (substantivo ? arrumar(nome) : '');
  if (!titulo) return null;
  return { tipo: 'evento', titulo: comoFoiDito(titulo, falado), date: date ?? todayISO(), time };
}

function tarefa(resto: string, falado: string): Intencao | null {
  const { date, resto: semData } = extrairData(resto);
  const { categoria, resto: semCat } = extrairCategoria(semData);
  const titulo = arrumar(semCat);
  return titulo ? { tipo: 'tarefa', titulo: comoFoiDito(titulo, falado), categoria, dueDate: date } : null;
}

/**
 * Interpreta a frase falada. `null` = não entendi — a tela cai no modo
 * manual em vez de criar algo errado.
 *
 * O comando que ABRE a frase manda ("anotar que gastei 50" é nota; "lembrar
 * de pagar 50" é tarefa). Sem comando no começo: dinheiro dito em qualquer
 * lugar, "tenho <compromisso> <quando>", e por fim um verbo no infinitivo
 * ("pagar o boleto sexta") vira tarefa.
 */
export function interpretar(falado: string): Intencao | null {
  const texto = limpar(falado);
  if (!texto) return null;

  const remocao = interpretarRemocao(texto, falado);
  if (remocao) return remocao;

  const gatilho = GATILHOS.find((g) => g.re.test(texto));
  const dito = (texto.match(gatilho?.re ?? /$^/)?.[0] ?? '').trim();
  const semGatilho = gatilho ? texto.replace(gatilho.re, ' ').trim() : texto;

  switch (gatilho?.tipo) {
    case 'nota':
      return nota(falado);
    case 'investimento': {
      if (FUTURO.test(texto)) return null;
      const inv = interpretarInvestimento(semGatilho);
      if (inv) return inv;
      // "coloquei 50 de gasolina": não era investimento — segue como dinheiro.
      return lerDinheiro(texto, falado, null);
    }
    case 'gasto':
      return lerDinheiro(texto, falado, 'gasto');
    case 'entrada':
      return lerDinheiro(texto, falado, 'entrada');
    case 'evento':
      return compromisso(semGatilho, dito, falado);
    case 'tarefa':
      return tarefa(semGatilho, falado);
  }

  // Nenhum comando no começo: dinheiro dito em qualquer lugar da frase.
  const dinheiro = lerDinheiro(texto, falado, null);
  if (dinheiro) return dinheiro;

  // "tenho dentista amanhã às 14", "tenho reunião amanhã": compromisso, se
  // disser quando.
  const tenho = texto.match(/^tenho\s+(?!que\b|\d)(.+)$/);
  if (tenho) {
    const { date } = extrairData(tenho[1]);
    const { time } = extrairHora(tenho[1]);
    if (date || time) return compromisso(tenho[1], '', falado);
    return null;
  }

  // "pagar o boleto sexta", "tirar o lixo amanhã": começa com verbo no
  // infinitivo e não tem valor → é um lembrete.
  // "excluir a nota": pedido de remoção que não disse qual — não vira tarefa.
  const pedidoDeRemocao = VERBO_REMOVER.test(texto) && ALVOS.some(([re]) => re.test(texto));
  if (!pedidoDeRemocao && /^[a-z]{3,}(ar|er|ir)\s+\S/.test(texto) && !/\d/.test(texto.replace(/\bdia \d+|\d+\/\d+/g, ''))) {
    return tarefa(texto, falado);
  }

  // Sem palavra-chave, mas disse QUANDO ("15/09 show de comédia", "dentista
  // amanhã às 14"): é compromisso (dono, 28/10: "espero que seja mais
  // flexível"). A tela confirma antes de criar (Cancelar | Criar).
  if (!pedidoDeRemocao) {
    const { date } = extrairData(texto);
    const { time } = extrairHora(texto);
    if (date || time) {
      // "vou pagar o boleto amanhã" = tarefa "Pagar o boleto";
      // "vou ao dentista amanhã" / "tenho 3 provas sexta" = compromisso.
      const vouFazer = texto.match(/^vou\s+([a-z]{3,}(?:ar|er|ir)\s+.+)$/);
      if (vouFazer) return tarefa(vouFazer[1], falado);
      const resto = texto.replace(/^(?:vou|tenho|ir)\s+(?:(?:ao|a|na|no|pra|para|pro)\s+)?/, '');
      return compromisso(resto, '', falado);
    }
  }
  return null;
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

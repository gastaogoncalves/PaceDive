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
  | { tipo: 'gasto'; desc: string; valor: number; fixo: boolean }
  | { tipo: 'entrada'; desc: string; valor: number }
  | { tipo: 'nota'; titulo: string }
  | { tipo: 'evento'; titulo: string; date: string; time: string | null };

const limpar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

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
function extrairValor(texto: string): { valor: number | null; resto: string } {
  const NUM = /(^|\s|r\$\s?|por\s|a\s)(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(reais|real|conto|pila)?/g;

  const achados = [...texto.matchAll(NUM)].map((m) => ({
    texto: m[0],
    numero: m[2],
    aposPreposicao: /por\s|a\s|r\$/.test(m[1]),
    comMoeda: !!m[3],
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
  const valor = parseFloat(bruto);
  if (!Number.isFinite(valor) || valor <= 0) return { valor: null, resto: texto };

  return { valor, resto: texto.replace(escolhido.texto, ' ') };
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
  { tipo: 'gasto', re: /^(gastei|paguei|comprei|gasto de|adicionar gasto|novo gasto|lancar gasto)\b/ },
  { tipo: 'entrada', re: /^(recebi|entrada de|ganhei|adicionar entrada|nova entrada|caiu)\b/ },
  { tipo: 'evento', re: /^(agendar|marcar|compromisso|evento|reuniao)\b/ },
  { tipo: 'nota', re: /^(anotar|anota|nota|nova nota|escrever)\b/ },
  { tipo: 'tarefa', re: /^(adicionar tarefa|nova tarefa|tarefa|adicionar|lembrar de|lembrar|preciso de|preciso|tenho que)\b/ },
];

/**
 * Interpreta a frase falada. `null` = não entendi — a tela cai no modo
 * manual em vez de criar algo errado.
 */
export function interpretar(falado: string): Intencao | null {
  const texto = limpar(falado);
  if (!texto) return null;

  const gatilho = GATILHOS.find((g) => g.re.test(texto));
  if (!gatilho) return null;

  const semGatilho = texto.replace(gatilho.re, ' ').trim();

  switch (gatilho.tipo) {
    case 'gasto': {
      const { valor, resto } = extrairValor(semGatilho);
      if (valor === null) return null; // gasto sem valor não é gasto
      const fixo = /\b(fixo|todo mes|mensal|assinatura)\b/.test(resto);

      const limpo = arrumar(resto.replace(/\b(fixo|todo mes|mensal)\b/g, ''));
      // "dois guarda-chuvas" vira "2x Guarda-chuva", em vez de repetir a frase
      const { qtd, resto: semQtd } = extrairQuantidade(limpo.toLowerCase());
      const nome = arrumar(qtd ? semQtd.split(' ').map(singular).join(' ') : limpo);

      return {
        tipo: 'gasto',
        desc: nome ? (qtd ? `${qtd}x ${nome}` : nome) : 'Gasto',
        valor,
        fixo,
      };
    }
    case 'entrada': {
      const { valor, resto } = extrairValor(semGatilho);
      if (valor === null) return null;
      return { tipo: 'entrada', desc: arrumar(resto) || 'Entrada', valor };
    }
    case 'evento': {
      const { date, resto } = extrairData(semGatilho);
      const { time, resto: semHora } = extrairHora(resto);
      const titulo = arrumar(semHora);
      if (!titulo) return null;
      return { tipo: 'evento', titulo, date: date ?? todayISO(), time };
    }
    case 'nota': {
      const titulo = arrumar(semGatilho);
      return titulo ? { tipo: 'nota', titulo } : null;
    }
    case 'tarefa': {
      const { date, resto } = extrairData(semGatilho);
      const { categoria, resto: semCat } = extrairCategoria(resto);
      const titulo = arrumar(semCat);
      return titulo ? { tipo: 'tarefa', titulo, categoria, dueDate: date } : null;
    }
  }
}

/** Frase de confirmação pra mostrar antes de gravar. */
export function descrever(i: Intencao): string {
  switch (i.tipo) {
    case 'tarefa':
      return `Tarefa "${i.titulo}"${i.dueDate ? ` para ${i.dueDate.split('-').reverse().slice(0, 2).join('/')}` : ''}`;
    case 'gasto':
      return `Gasto de R$ ${i.valor.toFixed(2)} — ${i.desc}${i.fixo ? ' (todo mês)' : ''}`;
    case 'entrada':
      return `Entrada de R$ ${i.valor.toFixed(2)} — ${i.desc}`;
    case 'nota':
      return `Nota "${i.titulo}"`;
    case 'evento': {
      const dia = i.date.split('-').reverse().slice(0, 2).join('/');
      return `Compromisso "${i.titulo}" em ${dia}${i.time ? ` às ${i.time}` : ''}`;
    }
  }
}

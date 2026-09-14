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

/** Valor em reais: "50", "50,90", "1.200,50", "50 reais", "50 conto" */
function extrairValor(texto: string): { valor: number | null; resto: string } {
  const m = texto.match(/\b(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(?:reais|real|conto|pila|r\$)?\b/);
  if (!m) return { valor: null, resto: texto };

  let bruto = m[1];
  // "1.200,50" -> 1200.50   |   "50,90" -> 50.90   |   "50.90" -> 50.90
  if (bruto.includes(',')) bruto = bruto.replace(/\./g, '').replace(',', '.');
  const valor = parseFloat(bruto);
  if (!Number.isFinite(valor) || valor <= 0) return { valor: null, resto: texto };

  return { valor, resto: texto.replace(m[0], ' ') };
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
const INICIO = /^(de|do|da|dos|das|com|no|na|nos|nas|em|para|pra|pro|o|a|os|as|um|uma)\b\s*/;
const FIM = /\s*\b(de|do|da|com|no|na|em|para|pra|pro)\s*$/;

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
      const desc = arrumar(resto.replace(/\b(fixo|todo mes|mensal)\b/g, ''));
      return { tipo: 'gasto', desc: desc || 'Gasto', valor, fixo };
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

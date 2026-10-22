// O que o widget da tela inicial mostra (pedido do dono, 08/10; prévia
// previas/proximos-passos.html, parte 2): o PRÓXIMO dia que tem compromisso
// — hoje, se ainda falta algo hoje; senão, o próximo dia marcado. Os 2
// próximos pela hora; o resto vira "+N". No dia de hoje, o que já passou sai.
// Função pura (teste em widgetAgenda.test.ts): o widget roda com o app
// fechado e só lê o que o app deixou guardado.

export interface CompromissoDoWidget {
  /** AAAA-MM-DD (já com a repetição expandida). */
  date: string;
  /** HH:MM, ou null = dia todo. */
  time: string | null;
  title: string;
  /** Cor já resolvida pro tema claro (a mesma do calendário). */
  cor: string;
  /** "Trabalho", "Faculdade"… */
  tipo: string;
}

export interface DiaDoWidget {
  data: string;
  /** "Hoje", "Amanhã" ou o dia da semana ("Terça"). */
  titulo: string;
  /** "9 de out". */
  dataCurta: string;
  /** Número do dia e a sigla ("QUI"), pro 4×1. */
  numero: number;
  sigla: string;
  /** Quantos o dia tem no total (os que já passaram hoje não contam). */
  total: number;
  /** Os 2 próximos. */
  itens: CompromissoDoWidget[];
  /** O que não coube. */
  resto: CompromissoDoWidget[];
}

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const SIGLAS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function maisUmDia(data: string): string {
  const [a, m, d] = data.split('-').map(Number);
  return iso(new Date(a, m - 1, d + 1));
}

export function diaDoWidget(compromissos: CompromissoDoWidget[], agora: Date): DiaDoWidget | null {
  const hoje = iso(agora);
  const hora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
  // Hoje: "dia todo" fica enquanto o dia não acaba; com hora, só o que não passou.
  const valendo = compromissos.filter((c) => c.date > hoje || (c.date === hoje && (c.time === null || c.time >= hora)));
  if (valendo.length === 0) return null;
  const data = valendo.reduce((menor, c) => (c.date < menor ? c.date : menor), valendo[0].date);
  // dia todo primeiro, depois pela hora
  const doDia = valendo
    .filter((c) => c.date === data)
    .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.title.localeCompare(b.title));
  const [ano, mes, dia] = data.split('-').map(Number);
  const semana = new Date(ano, mes - 1, dia).getDay();
  return {
    data,
    titulo: data === hoje ? 'Hoje' : data === maisUmDia(hoje) ? 'Amanhã' : DIAS[semana],
    dataCurta: `${dia} de ${MESES[mes - 1]}`,
    numero: dia,
    sigla: SIGLAS[semana],
    total: doDia.length,
    itens: doDia.slice(0, 2),
    resto: doDia.slice(2),
  };
}

/** "+2 mais tarde · 19:00 Aula, 21:00 Academia" (a linha de baixo do 4×2). */
export function linhaDoResto(resto: CompromissoDoWidget[]): string {
  if (resto.length === 0) return '';
  const quais = resto.map((c) => (c.time ? `${c.time} ${c.title}` : c.title)).join(', ');
  return `+${resto.length} mais tarde · ${quais}`;
}

// ---------------------------------------------------------------- o mês (4×2)
// O widget grande (2.66.4, referência do dono: o calendário "Dynamic Island on
// One UI"): à esquerda o mês e o dia grandes ("OUT." / "22"), à direita a
// grade do mês (semana começa no domingo), hoje destacado e um sublinhado na
// cor do 1º compromisso de cada dia (o mesmo sinal do Calendário do app);
// embaixo, o dia da semana por extenso.

export interface DiaDaGrade {
  numero: number;
  hoje: boolean;
  /** Cor do 1º compromisso do dia (pela hora), ou null. */
  cor: string | null;
}

export interface MesDoWidget {
  /** "OUT." */
  mes: string;
  numero: number;
  /** "quinta-feira" */
  semana: string;
  /** Semanas do mês, 7 casas cada; null = fora do mês. */
  semanas: (DiaDaGrade | null)[][];
}

const POR_EXTENSO = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

export function mesDoWidget(compromissos: CompromissoDoWidget[], agora: Date): MesDoWidget {
  const ano = agora.getFullYear();
  const m = agora.getMonth();
  const hoje = agora.getDate();
  const diasNoMes = new Date(ano, m + 1, 0).getDate();
  const vazias = new Date(ano, m, 1).getDay();

  const primeiro = new Map<number, CompromissoDoWidget>();
  for (const c of compromissos) {
    const [a, mm, d] = c.date.split('-').map(Number);
    if (a !== ano || mm !== m + 1) continue;
    const atual = primeiro.get(d);
    if (!atual || (c.time ?? '') < (atual.time ?? '')) primeiro.set(d, c);
  }

  const casas: (DiaDaGrade | null)[] = Array.from({ length: vazias }, () => null);
  for (let d = 1; d <= diasNoMes; d++) casas.push({ numero: d, hoje: d === hoje, cor: primeiro.get(d)?.cor ?? null });
  while (casas.length % 7) casas.push(null);

  const semanas: (DiaDaGrade | null)[][] = [];
  for (let i = 0; i < casas.length; i += 7) semanas.push(casas.slice(i, i + 7));

  return { mes: `${MESES[m].toUpperCase()}.`, numero: hoje, semana: POR_EXTENSO[agora.getDay()], semanas };
}

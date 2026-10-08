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

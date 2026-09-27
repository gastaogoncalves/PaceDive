// Os números do Perfil: a semana, a sequência e as conquistas.
//
// A ideia vem de apps de corrida como o Nike Run Club: competir consigo
// mesmo, não com os outros. Tudo sai de dados que o app já tem (treinos
// registrados, tarefas, medições do contador) — nada é pedido a mais.
//
// Funções puras: quem chama passa o `hoje`, e o teste confere sem relógio.

import { addDays, weekdayIndex } from './date';

/** Domingo da semana de `iso` — a semana do app começa no domingo, como a grade. */
export function inicioDaSemana(iso: string): string {
  return addDays(iso, -weekdayIndex(iso));
}

/** Dias diferentes com treino registrado na semana de `hoje`. */
export function treinosNaSemana(datas: string[], hoje: string): number {
  const inicio = inicioDaSemana(hoje);
  const fim = addDays(inicio, 6);
  return new Set(datas.filter((d) => d >= inicio && d <= fim)).size;
}

/**
 * Semanas seguidas com pelo menos um treino, contando pra trás.
 *
 * A semana atual só entra se já tem treino: numa segunda-feira sem treino
 * ainda, a sequência continua valendo pelas semanas anteriores — ela só
 * quebra quando uma semana inteira passa em branco.
 */
export function semanasSeguidas(datas: string[], hoje: string): number {
  const semanas = new Set(datas.map(inicioDaSemana));
  let semana = inicioDaSemana(hoje);
  if (!semanas.has(semana)) semana = addDays(semana, -7);
  let n = 0;
  while (semanas.has(semana)) {
    n++;
    semana = addDays(semana, -7);
  }
  return n;
}

/**
 * Meta de treinos por semana: os dias marcados no hábito de academia/treino.
 * Sem esse hábito, não há meta — e o anel mostra só a contagem.
 */
export function metaSemanal(habitos: { name: string; days: boolean[] }[]): number | null {
  const h = habitos.find((x) => /academia|treino|muscula/i.test(x.name));
  const dias = h ? h.days.filter(Boolean).length : 0;
  return dias > 0 ? dias : null;
}

export interface Conquista {
  id: string;
  titulo: string;
  icone: string;
  /** A cor da área no app (nome da paleta): treino, tarefa, contador... */
  cor: CorDaTrilha;
  /** Quanto já tem e quanto precisa. */
  atual: number;
  alvo: number;
  feita: boolean;
}

export type CorDaTrilha = 'pink' | 'primary' | 'green' | 'teal';

interface Totais {
  treinos: number;
  semanasSeguidas: number;
  tarefasFeitas: number;
  medicoes: number;
}

// Marcos, do mais fácil ao mais difícil em cada trilha. Só aparece o próximo
// de cada trilha ainda não alcançado — uma prateleira de 20 medalhas cinza
// desanima mais do que motiva.
const TRILHAS: { chave: keyof Totais; icone: string; cor: CorDaTrilha; marcos: [number, string][] }[] = [
  {
    chave: 'treinos',
    icone: 'barbell',
    cor: 'pink', // a mesma do Treino na Rotina
    marcos: [
      [1, 'Primeiro treino'],
      [10, '10 treinos'],
      [50, '50 treinos'],
      [100, '100 treinos'],
      [250, '250 treinos'],
    ],
  },
  {
    chave: 'semanasSeguidas',
    icone: 'flame',
    cor: 'primary',
    marcos: [
      [2, '2 semanas seguidas'],
      [4, '1 mês sem falhar'],
      [12, '3 meses sem falhar'],
      [26, '6 meses sem falhar'],
    ],
  },
  {
    chave: 'tarefasFeitas',
    icone: 'checkmark-done',
    cor: 'green',
    marcos: [
      [1, 'Primeira tarefa'],
      [25, '25 tarefas'],
      [100, '100 tarefas'],
      [500, '500 tarefas'],
    ],
  },
  {
    chave: 'medicoes',
    icone: 'stopwatch',
    cor: 'teal', // a mesma do Contador na Rotina
    marcos: [
      [1, 'Primeira medição'],
      [10, '10 medições'],
      [50, '50 medições'],
    ],
  },
];

/**
 * As conquistas: as já feitas (a maior de cada trilha) e, pra cada trilha, a
 * próxima que falta. Feitas primeiro.
 */
export function conquistas(t: Totais): Conquista[] {
  const feitas: Conquista[] = [];
  const proximas: Conquista[] = [];
  for (const trilha of TRILHAS) {
    const atual = t[trilha.chave];
    const alcancados = trilha.marcos.filter(([alvo]) => atual >= alvo);
    const maior = alcancados[alcancados.length - 1];
    if (maior) {
      feitas.push({ id: `${trilha.chave}-${maior[0]}`, titulo: maior[1], icone: trilha.icone, cor: trilha.cor, atual, alvo: maior[0], feita: true });
    }
    const proximo = trilha.marcos.find(([alvo]) => atual < alvo);
    if (proximo) {
      proximas.push({ id: `${trilha.chave}-${proximo[0]}`, titulo: proximo[1], icone: trilha.icone, cor: trilha.cor, atual, alvo: proximo[0], feita: false });
    }
  }
  return [...feitas, ...proximas];
}

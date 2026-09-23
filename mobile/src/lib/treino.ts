import type { WorkoutDay, WorkoutLog } from '../data/types';
import { addDays, todayISO } from './date';

// Progresso da academia calculado a partir dos treinos registrados.
//
// Tudo aqui é derivado: o app guarda só "fiz push no dia X", e sequência,
// semana e sugestão saem daí. Guardar números agregados no banco daria
// estado duplicado pra sair de sincronia.

export interface ProgressoTreino {
  feitosNaSemana: number;
  sequencia: number; // dias seguidos com treino, contando de hoje/ontem
  treinouHoje: WorkoutDay | null;
  sugestao: WorkoutDay; // qual divisão faz sentido hoje
  ultimos7: { data: string; day: WorkoutDay | null }[];
}

const ORDEM: WorkoutDay[] = ['push', 'pull', 'legs'];

/** Segunda-feira da semana de uma data. */
function inicioDaSemana(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  const diff = (d.getDay() + 6) % 7; // segunda = 0
  return addDays(iso, -diff);
}

export function calcularProgresso(logs: WorkoutLog[]): ProgressoTreino {
  const hoje = todayISO();
  const porData = new Map(logs.map((l) => [l.date, l.day]));

  const segunda = inicioDaSemana(hoje);
  const feitosNaSemana = logs.filter((l) => l.date >= segunda && l.date <= hoje).length;

  // Sequência: conta pra trás. Começa em hoje se treinou hoje, senão em
  // ontem — não ter treinado ainda HOJE não quebra uma sequência.
  let sequencia = 0;
  let cursor = porData.has(hoje) ? hoje : addDays(hoje, -1);
  while (porData.has(cursor)) {
    sequencia++;
    cursor = addDays(cursor, -1);
  }

  const ultimos7 = Array.from({ length: 7 }, (_, i) => {
    const data = addDays(hoje, -(6 - i));
    return { data, day: porData.get(data) ?? null };
  });

  // Sugestão: a divisão seguinte à última feita, em ciclo push -> pull -> legs.
  //
  // Treino livre não conta pra rotação: nadar na quarta não faz o ciclo andar,
  // então na quinta a sugestão continua de onde a última divisão parou.
  const ultimo = [...logs]
    .sort((a, b) => b.date.localeCompare(a.date))
    .find((l) => ORDEM.includes(l.day));
  const sugestao = ultimo ? ORDEM[(ORDEM.indexOf(ultimo.day) + 1) % ORDEM.length] : 'push';

  return {
    feitosNaSemana,
    sequencia,
    treinouHoje: porData.get(hoje) ?? null,
    sugestao,
    ultimos7,
  };
}

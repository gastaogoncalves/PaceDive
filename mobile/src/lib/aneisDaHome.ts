// Os quatro anéis da Home (2.65.0 — tela "O" escolhida pelo dono nas
// prévias previas/home-o2.html e home-exemplos.html). Cada um diz quanto do
// dia/semana/mês já andou, só com número: Tarefas (feitas hoje), Treino
// (semana ÷ meta do hábito de academia), Agenda (compromissos de hoje que já
// passaram) e Financeiro (quanto do que entrou no mês já saiu). Função pura.
//
// Cor com significado: laranja = andando; cheio = verde (feito); Financeiro
// é gasto, então vermelho sempre. Sem dado = "—" e anel vazio.

export type CorDoAnel = 'progresso' | 'feito' | 'gasto';

export interface Anel {
  chave: 'tarefas' | 'treino' | 'agenda' | 'financeiro';
  texto: string;
  /** De 0 a 1 — quanto do anel fica pintado. */
  fracao: number;
  cor: CorDoAnel;
}

export interface DadosDosAneis {
  /** Tarefas com prazo hoje (feitas ou não). */
  tarefasDeHoje: { done: boolean }[];
  treinosNaSemana: number;
  metaSemanal: number | null;
  /** Compromissos de hoje, já com as repetições abertas. */
  compromissosDeHoje: { time?: string | null }[];
  /** "HH:MM" de agora. */
  agora: string;
  gastosDoMes: number;
  entradasDoMes: number;
  valoresOcultos: boolean;
}

const VAZIO = '—';

function progresso(chave: Anel['chave'], feito: number, total: number): Anel {
  if (total <= 0) return { chave, texto: VAZIO, fracao: 0, cor: 'progresso' };
  const fracao = Math.min(1, feito / total);
  return { chave, texto: `${feito}/${total}`, fracao, cor: fracao >= 1 ? 'feito' : 'progresso' };
}

export function aneisDaHome(d: DadosDosAneis): Anel[] {
  const tarefas = progresso('tarefas', d.tarefasDeHoje.filter((t) => t.done).length, d.tarefasDeHoje.length);

  const treino: Anel =
    d.metaSemanal && d.metaSemanal > 0
      ? progresso('treino', d.treinosNaSemana, d.metaSemanal)
      : { chave: 'treino', texto: String(d.treinosNaSemana), fracao: 0, cor: 'progresso' };

  // compromisso "dia todo" só conta como passado quando o dia acaba
  const passados = d.compromissosDeHoje.filter((c) => !!c.time && c.time <= d.agora).length;
  const agenda = progresso('agenda', passados, d.compromissosDeHoje.length);

  // Escondido, a proporção também some: ela entrega quanto você gasta.
  const financeiro: Anel =
    d.valoresOcultos || d.entradasDoMes <= 0
      ? { chave: 'financeiro', texto: VAZIO, fracao: 0, cor: 'gasto' }
      : {
          chave: 'financeiro',
          texto: `${Math.round((d.gastosDoMes / d.entradasDoMes) * 100)}%`,
          fracao: Math.min(1, d.gastosDoMes / d.entradasDoMes),
          cor: 'gasto',
        };

  return [tarefas, treino, agenda, financeiro];
}

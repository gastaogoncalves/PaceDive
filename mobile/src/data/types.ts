import type { ItemDaCompra } from '../lib/compras';
// Modelo de dados do app — espelha o schema que a API expõe (api/src/db/schema.ts).

export type TaskCategory = 'trabalho' | 'faculdade' | 'pessoal' | 'academia';

export const TASK_CATEGORIES: TaskCategory[] = ['trabalho', 'faculdade', 'pessoal', 'academia'];

export const CATEGORY_LABEL: Record<TaskCategory, string> = {
  trabalho: 'Trabalho',
  faculdade: 'Faculdade',
  pessoal: 'Pessoal',
  academia: 'Academia',
};

export interface Task {
  id: number;
  title: string;
  category: TaskCategory;
  dueDate: string | null; // YYYY-MM-DD
  done: boolean;
}

export interface Habit {
  id: string;
  name: string;
  days: boolean[]; // 7 posições, domingo -> sábado
}

// Texto livre, e não uma lista fechada.
//
// As seis opções abaixo continuam sendo o atalho — cobrem o comum e evitam
// digitar —, mas quem tem um assunto que não está entre elas escreve o dele.
// Uma lista fechada é uma decisão de quem programou virando limite de quem usa.
export type EventType = string;

export type EventRepeat =
  | 'nenhum'
  | 'diaria'
  | 'semanal'
  | 'quinzenal'
  | 'mensal'
  | 'mensal_ultimo'
  | 'mensal_ultimo_util'
  | 'anual';

/** O que aparece de primeira. As variações do mensal só abrem ao escolher ele. */
export const EVENT_REPEATS: EventRepeat[] = ['nenhum', 'diaria', 'semanal', 'quinzenal', 'mensal', 'anual'];

/**
 * As três formas de "todo mês".
 *
 * Aparecem só depois de escolher mensal, porque de outro jeito seriam sete
 * opções de repetição na tela e cinco delas raramente usadas. "Todo dia 10" é
 * o comum; último dia e último dia útil existem pra conta e fechamento, que é
 * quando a diferença importa.
 */
export const REPETICOES_MENSAIS: EventRepeat[] = ['mensal', 'mensal_ultimo', 'mensal_ultimo_util'];

export const REPEAT_LABEL: Record<EventRepeat, string> = {
  nenhum: 'Uma vez',
  diaria: 'Todo dia',
  semanal: 'Toda semana',
  quinzenal: 'A cada 15 dias',
  mensal: 'Todo mês',
  mensal_ultimo: 'Último dia do mês',
  mensal_ultimo_util: 'Último dia útil',
  anual: 'Todo ano',
};

export const EVENT_TYPES: EventType[] = ['reuniao', 'prova', 'entrega', 'faculdade', 'trabalho', 'pessoal'];

/**
 * As cores oferecidas pra marcar um compromisso.
 *
 * São chaves da paleta, não valores: assim cada uma já vem na versão certa do
 * tema em uso, em vez de um hex escolhido no claro que some no escuro.
 */
export const CORES_DE_EVENTO = ['blue', 'teal', 'violet', 'pink', 'green', 'danger'] as const;
export type CorDeEvento = (typeof CORES_DE_EVENTO)[number];

export const EVENT_LABEL: Record<EventType, string> = {
  reuniao: 'Reunião',
  prova: 'Prova',
  entrega: 'Entrega',
  faculdade: 'Faculdade',
  trabalho: 'Trabalho',
  pessoal: 'Pessoal',
};

export interface AppEvent {
  id: number;
  title: string;
  type: EventType;
  date: string; // YYYY-MM-DD
  time: string | null;
  repeat: EventRepeat;
  /** A cor escolhida ao marcar. Pinta o sublinhado do dia no calendário. */
  color?: string | null;
}

export interface Note {
  id: number;
  title: string;
  category: TaskCategory;
  content: string;
  updatedAt: string; // ISO
}

export type ExpenseType = 'fixo' | 'variavel';

export interface Expense {
  id: number;
  desc: string;
  /** Data do gasto (YYYY-MM-DD) — separada de createdAt. */
  date: string;
  /** Repete todo mês: a listagem projeta sem você redigitar. */
  recurring: boolean;
  // A coluna é `numeric` no Postgres e o driver devolve STRING em JSON.
  // A camada de api.ts normaliza pra number antes de chegar nas telas —
  // sem isso, qualquer .toFixed() aqui quebraria em runtime.
  amount: number;
  type: ExpenseType;
  /**
   * Categoria dada pelo classificador (mercado, saúde…). Nula quando ele não
   * reconheceu — que é "ninguém classificou", diferente de "outros".
   */
  category?: string | null;
}

// 'auto' continua no tipo porque existe gravado no banco de quem já escolheu,
// e ler um valor que o tipo nega quebraria a tela. Ele só não é mais OFERECIDO:
// escolher entre duas opções é imediato, e a terceira só adiava a escolha.
export type Tema = 'escuro' | 'claro' | 'auto';

export const TEMAS: Tema[] = ['escuro', 'claro'];

export const TEMA_LABEL: Record<Tema, string> = {
  escuro: 'Escuro',
  claro: 'Claro',
  auto: 'Do sistema',
};

export interface Settings {
  monthlyBudget: number;
  displayName: string;
  avatarUri: string | null;
  accentColor: string | null;
  theme: Tema;
}

// 'livre' é treino sem divisão: o dia em que você foi e fez outra coisa —
// natação, uma aula, um treino improvisado. Existe porque o contrário de "não
// treinei" não é só push/pull/legs, e obrigar a escolher uma das três fazia o
// histórico mentir sobre o que você fez.
// Texto livre, como o tipo de compromisso.
//
// As quatro abaixo são o atalho — cobrem a divisão clássica —, mas quem treina
// "peito e tríceps" ou "funcional" precisava caber, e não cabia: a lista
// fechada era a divisão de UMA pessoa virando a de todo mundo.
export type WorkoutDay = string;

/** As divisões do ciclo. 'livre' fica FORA: não entra na rotação. */
export const WORKOUT_SPLITS: WorkoutDay[] = ['push', 'pull', 'legs'];

export const WORKOUT_DAYS: WorkoutDay[] = ['push', 'pull', 'legs', 'livre'];

export const WORKOUT_DAY_LABEL: Record<WorkoutDay, string> = {
  push: 'Peito (Push)',
  pull: 'Costas (Pull)',
  legs: 'Perna (Legs)',
  livre: 'Livre',
};

export interface WorkoutExercise {
  id: number;
  day: WorkoutDay;
  name: string;
  exerciseId: string | null; // id no banco de animações
  gif: string | null; // arquivo .gif
  sets: number;
  reps: string;
  position: number;
  /** Carga em kg. numeric no Postgres chega como string — api.ts normaliza. */
  weight: number | null;
}

export interface Profile {
  id: number;
  name: string;
}

export interface Income {
  id: number;
  desc: string;
  amount: number; // numeric -> normalizado em api.ts
  date: string; // YYYY-MM-DD
  recurring: boolean;
  /** Último dia em que ainda vale. Preenchido quando a entrada é reajustada. */
  until?: string | null;
}

export interface Investment {
  id: number;
  institution: string;
  product: string;
  rate: string | null; // ex.: '130% do CDI'
  amount: number;
  /** Desde quando rende (AAAA-MM-DD). */
  appliedAt: string;
  /** Calculado no servidor com o CDI do Banco Central. null = sem como calcular. */
  rendimento: Rendimento | null;
}

export interface Rendimento {
  bruto: number;
  ir: number;
  liquido: number;
  saldoLiquido: number;
  dias: number;
  diasUteis: number;
  aliquotaIr: number;
  percentualCdi: number;
}

export type AssetKind = 'imovel' | 'veiculo' | 'outro';

export const ASSET_KINDS: AssetKind[] = ['imovel', 'veiculo', 'outro'];

export const ASSET_KIND_LABEL: Record<AssetKind, string> = {
  imovel: 'Imóvel',
  veiculo: 'Veículo',
  outro: 'Outro',
};

export interface Asset {
  id: number;
  kind: AssetKind;
  name: string;
  value: number;
  /** Saldo devedor quando financiado. Líquido = value - debt. */
  debt: number | null;
  /** Campos específicos do tipo — ver CAMPOS_POR_TIPO em lib/patrimonio.ts */
  details: Record<string, string>;
}

export interface ShoppingItem {
  id: number;
  name: string;
  qty: number;
  unit: string;
  checked: boolean;
  /** Preenchidos depois da compra, pela nota fiscal. */
  price: number | null;
  brand: string | null;
}

export interface WishOption {
  id: number;
  url: string | null;
  price: number | null;
  description: string | null;
  createdAt: string;
}

export interface Wish {
  id: number;
  title: string;
  note: string | null;
  bought: boolean;
  options: WishOption[];
}

export interface WorkoutLog {
  id: number;
  day: WorkoutDay;
  date: string; // YYYY-MM-DD
  note: string | null;
}

// ------------------------------------------------------------ nota fiscal
export interface ItemNota {
  descricao: string;
  codigo: string | null;
  quantidade: number;
  unidade: string;
  valorUnitario: number;
  valorTotal: number;
  /** Derivados do nome do produto, pelo servidor. */
  categoria: string | null;
  marca: string | null;
  cluster: string | null;
  /** Preço por litro/quilo — é o que torna tamanhos diferentes comparáveis. */
  precoBase: number | null;
  unidadeBase: string | null;
  tamanho: string | null;
}

export interface InsightPreco {
  tipo: 'mais_caro' | 'mais_barato';
  descricao: string;
  texto: string;
  diferenca: number;
  percentual: number;
  /** Quanto a diferença pesou em reais nesta compra — é a ordem da lista. */
  impacto: number;
}

export interface NotaFiscal {
  chave: string | null;
  estabelecimento: string | null;
  cnpj: string | null;
  endereco: string | null;
  dataEmissao: string | null;
  total: number | null;
  formaPagamento: string | null;
  itens: ItemNota[];
  insights: InsightPreco[];
}

export interface Compra {
  id: number;
  chave: string;
  estabelecimento: string | null;
  date: string;
  total: string | null;
  itens: ItemDaCompra[];
}

// Onde o perfil está, pros feriados do calendário. `feriados` é a flag do
// calendário: mostrar ou não.
export interface Local {
  uf: string;
  ibge: number;
  cidade: string;
  feriados: boolean;
}

export interface Cidade {
  ibge: number;
  nome: string;
  uf: string;
}

export type TipoDeFeriado = 'nacional' | 'estadual' | 'municipal' | 'facultativo';

export interface Feriado {
  date: string;
  nome: string;
  tipo: TipoDeFeriado;
}

export const TIPO_DE_FERIADO_LABEL: Record<TipoDeFeriado, string> = {
  nacional: 'Feriado nacional',
  estadual: 'Feriado estadual',
  municipal: 'Feriado municipal',
  facultativo: 'Ponto facultativo',
};

// ---------------------------------------------------------------------- amigos
/** O que VOCÊ mostra aos seus amigos. Tudo começa desligado. */
export interface Compartilho {
  treinos: boolean;
  conquistas: boolean;
  treinoCopiavel: boolean;
}

export interface PessoaAmiga {
  amizadeId: number;
  perfilId: number;
  nome: string;
}

export interface Amigos {
  codigo: string;
  compartilho: Compartilho;
  amigos: PessoaAmiga[];
  recebidos: PessoaAmiga[];
  enviados: PessoaAmiga[];
}

export interface TreinoDeAmigo {
  id: number;
  profileId: number;
  nome: string;
  day: WorkoutDay;
  date: string;
}

/** O perfil de um amigo: cada bloco só vem se ele escolheu mostrar. */
export interface PerfilDeAmigo {
  perfilId: number;
  nome: string;
  compartilho: Compartilho;
  treinos?: { semana: number; sequencia: number; total: number; recentes: { day: WorkoutDay; date: string }[] };
  totais?: { treinos: number; semanasSeguidas: number; tarefasFeitas: number; medicoes: number };
  exercicios?: Pick<WorkoutExercise, 'day' | 'name' | 'exerciseId' | 'gif' | 'sets' | 'reps'>[];
}

export interface Mensagem {
  id: number;
  fromId: number;
  toId: number;
  text: string;
  createdAt: string;
}

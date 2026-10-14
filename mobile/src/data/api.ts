import {
  AppEvent,
  Expense,
  Habit,
  Asset,
  Income,
  Investment,
  Note,
  Profile,
  Settings,
  Local,
  Cidade,
  Feriado,
  ShoppingItem,
  Wish,
  WishOption,
  Task,
  WorkoutExercise,
  WorkoutLog,
  Compra,
  InsightPreco,
  NotaFiscal,
  Amigos,
  Compartilho,
  Mensagem,
  PerfilDeAmigo,
  TreinoDeAmigo,
} from './types';
import { tokenAtual } from './session';
import { guardar, lerGuardado } from './guardado';
import { avisarNaBarra, type AbaDaBarra } from './avisoNaBarra';
import { API_KEY, API_URL, apiIsConfigured } from './endereco';
import type { Registro } from '../lib/contador';
import { SEM_CONEXAO, comoFrase, ehFalhaDeRede, mensagemDeErro, recadoDoServidor } from '../lib/mensagemDeErro';
import type { Lugar } from '../lib/lugares';
import {
  mockEvents,
  mockExpenses,
  mockHabits,
  mockNotes,
  mockSettings,
  mockTasks,
} from './mockData';

// Sem EXPO_PUBLIC_API_URL definida, tudo cai num store em memória com dados de
// exemplo — dá pra mexer nas telas sem banco. Com a variável preenchida, as
// mesmas funções falam com a API publicada no Vercel. Na web o endereço é o
// próprio site, e a chave do app não viaja (veja `endereco.web.ts`).
export { apiIsConfigured };

// Quem se registrar aqui é chamado quando o servidor recusa a sessão.
//
// Sem isso, sessão expirada virava banner de erro em toda tela, pra sempre: o
// app continuava tentando, o servidor continuava recusando, e não havia
// caminho de volta pro login a não ser desinstalar ou sair na mão.
let aoPerderSessao: (() => void) | null = null;
export function quandoPerderSessao(fn: () => void) {
  aoPerderSessao = fn;
}

// Cache das leituras, pra tela não recomeçar do zero a cada visita.
//
// As abas desmontam ao sair (a navegação reseta, que foi o pedido), então
// voltar a uma aba remonta a tela e refaz TODAS as buscas dela — a Home
// dispara sete, o Financeiro cinco. Some a isso o banco serverless, que dorme
// e acorda, e cada troca de aba virava uma espera.
//
// Guardar a resposta resolve sem desfazer o reset: a tela remonta, mas lê da
// memória. Qualquer escrita limpa o cache inteiro — grosso de propósito, já
// que uma tarefa nova muda a Home, o resumo do mês e a lista, e rastrear isso
// item a item erra mais do que acerta.
const cache = new Map<string, { dados: unknown; quando: number }>();
const VALIDADE_MS = 45_000;

export function limparCache() {
  cache.clear();
}

/** Aquece o cache logo após entrar, pra primeira aba já abrir pronta. */
export async function precarregar(): Promise<void> {
  if (!apiIsConfigured) return;
  const agora = new Date().toISOString().slice(0, 7);
  await Promise.allSettled([
    request('/api/tasks'),
    request('/api/habits'),
    request('/api/events'),
    request('/api/settings'),
    request('/api/workout'),
    request('/api/workout/logs'),
    request(`/api/expenses?mes=${agora}`),
    request(`/api/incomes?mes=${agora}`),
    request('/api/investments'),
    request('/api/financeiro/resumo?meses=6'),
  ]);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  // Leitura que falhou por rede (Wi-Fi piscando, DNS que não respondeu — o
  // print do dono) tenta mais uma vez, 800 ms depois, antes de mostrar erro.
  // Só GET: repetir um POST poderia lançar o gasto duas vezes.
  const metodo = (options.method ?? 'GET').toUpperCase();
  const sessao = tokenAtual();
  try {
    let dados: T;
    try {
      dados = await requestUmaVez<T>(path, options);
    } catch (e) {
      if (metodo !== 'GET' || !(e instanceof Error) || e.message !== SEM_CONEXAO) throw e;
      await new Promise((r) => setTimeout(r, 800));
      dados = await requestUmaVez<T>(path, options);
    }
    // Deu certo: guarda a cópia no aparelho pra quando faltar internet.
    if (metodo === 'GET' && sessao) guardar(sessao, path, dados);
    return dados;
  } catch (e) {
    // Sem internet: a última cópia guardada, se houver (data/guardado.ts).
    if (metodo === 'GET' && sessao && e instanceof Error && e.message === SEM_CONEXAO) {
      const copia = await lerGuardado<T>(sessao, path);
      if (copia) {
        avisarSemInternet(copia.quando);
        return copia.dados;
      }
    }
    throw e;
  }
}

// ------------------------------------------------------------- sem internet
// Quem mostra o aviso ("Sem internet — mostrando o que estava salvo") se
// inscreve aqui; avisa no máximo 1 vez a cada 30 s.
const ouvintesSemInternet = new Set<(desde: number) => void>();
let ultimoAvisoSemInternet = 0;
export function quandoFicarSemInternet(f: (desde: number) => void): () => void {
  ouvintesSemInternet.add(f);
  return () => {
    ouvintesSemInternet.delete(f);
  };
}
function avisarSemInternet(desde: number) {
  if (Date.now() - ultimoAvisoSemInternet < 30_000) return;
  ultimoAvisoSemInternet = Date.now();
  ouvintesSemInternet.forEach((f) => f(desde));
}

async function requestUmaVez<T>(path: string, options: RequestInit = {}): Promise<T> {
  const metodo = (options.method ?? 'GET').toUpperCase();

  if (metodo === 'GET') {
    const guardado = cache.get(path);
    if (guardado && Date.now() - guardado.quando < VALIDADE_MS) {
      return guardado.dados as T;
    }
  } else {
    // Escreveu: o que estava guardado pode ter ficado errado agora.
    limparCache();
  }

  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 12000);

  // O token é lido UMA vez, aqui, e é este valor que julga a resposta lá
  // embaixo. Ler de novo na hora da resposta era uma corrida de verdade, e era
  // ela que derrubava a sessão a cada abertura do app:
  //
  //   1. o TemaProvider pede /api/settings no boot, antes de a sessão ser
  //      restaurada do cofre — requisição SEM token;
  //   2. o servidor responde 401, corretamente;
  //   3. nesse meio tempo a sessão termina de ser restaurada;
  //   4. o 401 chega, o código relia `tokenAtual()`, via um token, e concluía
  //      "a sessão expirou" — apagando o cofre e jogando pra tela de login.
  //
  // Daí o sintoma: abria, parecia que ia, e voltava pro login. E o servidor
  // nunca tinha recusado sessão nenhuma — havia 18 sessões válidas no banco,
  // uma por vez que isso aconteceu.
  const tokenUsado = tokenAtual();

  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(API_KEY ? { 'x-api-key': API_KEY } : {}),
        // Identifica QUEM está pedindo. Sem ele a API recusa: o padrão antigo
        // de cair no perfil 1 era o que deixava os dados abertos a qualquer um
        // que tivesse a chave do app.
        ...(tokenUsado ? { 'x-profile-token': tokenUsado } : {}),
        ...options.headers,
      },
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      // O recado que o servidor escreveu pra gente ler, quando há um.
      const recado = recadoDoServidor(body);

      if (res.status === 401) {
        // Só derruba a sessão se ESTA requisição tiver levado um token. 401 de
        // requisição que saiu sem token não diz nada sobre a sessão — diz que
        // ela ainda não tinha sido restaurada.
        if (tokenUsado !== null) {
          aoPerderSessao?.();
          throw new Error('Sua sessão expirou. Entre de novo.');
        }
        // Sem token, o 401 é do login em si (senha errada) ou de sessão ainda
        // não restaurada — o recado do servidor diz qual.
        throw new Error(recado ? comoFrase(recado) : 'Faça login para continuar.');
      }

      // Todo o resto vira frase de gente (lib/mensagemDeErro.ts): nada de
      // "Erro 400 da API: {json}" na tela.
      throw new Error(mensagemDeErro(res.status, body));
    }
    if (res.status === 204) return undefined as T;

    const dados = (await res.json()) as T;
    if (metodo === 'GET') cache.set(path, { dados, quando: Date.now() });
    return dados;
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error('O servidor demorou demais pra responder. Confira a internet e tente de novo.');
    }
    if (ehFalhaDeRede(e)) throw new Error(SEM_CONEXAO);
    throw e;
  } finally {
    clearTimeout(timeout);
  }
}

// ---------------------------------------------------------------- store local
const local = {
  tasks: [...mockTasks],
  habits: mockHabits.map((h) => ({ ...h, days: [...h.days] })),
  events: [...mockEvents],
  notes: [...mockNotes],
  expenses: [...mockExpenses],
  settings: { ...mockSettings },
  workout: [] as WorkoutExercise[],
  incomes: [] as Income[],
  investments: [] as Investment[],
  assets: [] as Asset[],
  shopping: [] as ShoppingItem[],
  wishes: [] as Wish[],
  workoutLogs: [] as WorkoutLog[],
  timings: [] as Registro[],
  local: null as Local | null,
};

const nextId = (rows: { id: number }[]) => Math.max(0, ...rows.map((r) => r.id)) + 1;

// -------------------------------------------------------------------- tarefas
export async function getTasks(): Promise<Task[]> {
  if (!apiIsConfigured) return [...local.tasks];
  return request<Task[]>('/api/tasks');
}

async function createTaskSemAviso(input: Omit<Task, 'id' | 'done'>): Promise<Task> {
  if (!apiIsConfigured) {
    const task: Task = { ...input, id: nextId(local.tasks), done: false };
    local.tasks = [task, ...local.tasks];
    return task;
  }
  return request<Task>('/api/tasks', { method: 'POST', body: JSON.stringify(input) });
}

export async function updateTask(id: number, patch: Partial<Task>): Promise<Task> {
  if (!apiIsConfigured) {
    local.tasks = local.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t));
    return local.tasks.find((t) => t.id === id)!;
  }
  return request<Task>(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
}

export async function deleteTask(id: number): Promise<void> {
  if (!apiIsConfigured) {
    local.tasks = local.tasks.filter((t) => t.id !== id);
    return;
  }
  await request(`/api/tasks/${id}`, { method: 'DELETE' });
}

// -------------------------------------------------------------------- hábitos
export async function getHabits(): Promise<Habit[]> {
  if (!apiIsConfigured) return local.habits.map((h) => ({ ...h, days: [...h.days] }));
  return request<Habit[]>('/api/habits');
}

export async function createHabit(input: Omit<Habit, 'id'>): Promise<Habit> {
  if (!apiIsConfigured) {
    const habit: Habit = { ...input, id: `h${Date.now()}` };
    local.habits = [...local.habits, habit];
    return habit;
  }
  return request<Habit>('/api/habits', { method: 'POST', body: JSON.stringify(input) });
}

export async function updateHabit(id: string, patch: Partial<Habit>): Promise<Habit> {
  if (!apiIsConfigured) {
    local.habits = local.habits.map((h) => (h.id === id ? { ...h, ...patch } : h));
    return local.habits.find((h) => h.id === id)!;
  }
  return request<Habit>(`/api/habits/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
}

export async function deleteHabit(id: string): Promise<void> {
  if (!apiIsConfigured) {
    local.habits = local.habits.filter((h) => h.id !== id);
    return;
  }
  await request(`/api/habits/${id}`, { method: 'DELETE' });
}

// --------------------------------------------------------------------- agenda
export async function getEvents(): Promise<AppEvent[]> {
  if (!apiIsConfigured) return [...local.events];
  return request<AppEvent[]>('/api/events');
}

async function createEventSemAviso(input: Omit<AppEvent, 'id'>): Promise<AppEvent> {
  if (!apiIsConfigured) {
    const ev: AppEvent = { ...input, id: nextId(local.events) };
    local.events = [...local.events, ev];
    return ev;
  }
  return request<AppEvent>('/api/events', { method: 'POST', body: JSON.stringify(input) });
}

export async function deleteEvent(id: number): Promise<void> {
  if (!apiIsConfigured) {
    local.events = local.events.filter((e) => e.id !== id);
    return;
  }
  await request(`/api/events/${id}`, { method: 'DELETE' });
}

// A rotina do dia (2.66.0): o que foi marcado como feito, por compromisso e dia.
export async function getMarcados(de: string, ate: string): Promise<{ eventId: number; date: string }[]> {
  if (!apiIsConfigured) return [];
  return request(`/api/marcados?de=${de}&ate=${ate}`);
}

export async function marcarFeito(m: { eventId: number; date: string; feito: boolean }): Promise<void> {
  if (!apiIsConfigured) return;
  await request('/api/marcados', { method: 'POST', body: JSON.stringify(m) });
}

export async function updateEvent(id: number, patch: Partial<AppEvent>): Promise<AppEvent> {
  if (!apiIsConfigured) {
    local.events = local.events.map((e) => (e.id === id ? { ...e, ...patch } : e));
    return local.events.find((e) => e.id === id)!;
  }
  return request<AppEvent>(`/api/events/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

// ---------------------------------------------------------------------- notas
export async function getNotes(): Promise<Note[]> {
  if (!apiIsConfigured) return [...local.notes];
  return request<Note[]>('/api/notes');
}

async function createNoteSemAviso(input: Omit<Note, 'id' | 'updatedAt'>): Promise<Note> {
  if (!apiIsConfigured) {
    const note: Note = { ...input, id: nextId(local.notes), updatedAt: new Date().toISOString() };
    local.notes = [note, ...local.notes];
    return note;
  }
  return request<Note>('/api/notes', { method: 'POST', body: JSON.stringify(input) });
}

export async function updateNote(id: number, patch: Partial<Note>): Promise<Note> {
  if (!apiIsConfigured) {
    local.notes = local.notes.map((n) =>
      n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n,
    );
    return local.notes.find((n) => n.id === id)!;
  }
  return request<Note>(`/api/notes/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
}

export async function deleteNote(id: number): Promise<void> {
  if (!apiIsConfigured) {
    local.notes = local.notes.filter((n) => n.id !== id);
    return;
  }
  await request(`/api/notes/${id}`, { method: 'DELETE' });
}

// ------------------------------------------------------------------- despesas
// `amount` é numeric no Postgres e chega como STRING no JSON. A normalização
// fica aqui, num lugar só, pra nenhuma tela precisar saber disso — era o bug
// que ia estourar no primeiro .toFixed() da tela de Financeiro.
type Raw<T, K extends keyof T> = Omit<T, K> & Record<K, string | number>;

const toExpense = (row: Raw<Expense, 'amount'>): Expense => ({
  ...row,
  amount: typeof row.amount === 'string' ? parseFloat(row.amount) : row.amount,
});

export async function getExpenses(mes?: string): Promise<Expense[]> {
  if (!apiIsConfigured) return [...local.expenses];
  const q = mes ? `?mes=${mes}` : '';
  return (await request<Raw<Expense, 'amount'>[]>(`/api/expenses${q}`)).map(toExpense);
}

async function createExpenseSemAviso(input: Omit<Expense, 'id'>): Promise<Expense> {
  if (!apiIsConfigured) {
    const exp: Expense = { ...input, id: nextId(local.expenses) };
    local.expenses = [exp, ...local.expenses];
    return exp;
  }
  return toExpense(
    await request<Raw<Expense, 'amount'>>('/api/expenses', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  );
}

export async function deleteExpense(id: number): Promise<void> {
  if (!apiIsConfigured) {
    local.expenses = local.expenses.filter((e) => e.id !== id);
    return;
  }
  await request(`/api/expenses/${id}`, { method: 'DELETE' });
}

// -------------------------------------------------------------------- ajustes
const toSettings = (row: Raw<Settings, 'monthlyBudget'>): Settings => ({
  ...row,
  monthlyBudget:
    typeof row.monthlyBudget === 'string' ? parseFloat(row.monthlyBudget) : row.monthlyBudget,
});

export async function getSettings(): Promise<Settings> {
  if (!apiIsConfigured) return { ...local.settings };
  return toSettings(await request<Raw<Settings, 'monthlyBudget'>>('/api/settings'));
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  if (!apiIsConfigured) {
    local.settings = { ...local.settings, ...patch };
    return { ...local.settings };
  }
  return toSettings(
    await request<Raw<Settings, 'monthlyBudget'>>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  );
}

// --------------------------------------------------------------------- treino
// `weight` é numeric no Postgres, então chega como string — mesma normalização
// que as despesas fazem, num lugar só.
const toWorkout = (row: Raw<WorkoutExercise, 'weight'>): WorkoutExercise => ({
  ...row,
  weight:
    row.weight === null || row.weight === undefined
      ? null
      : typeof row.weight === 'string'
        ? parseFloat(row.weight)
        : row.weight,
});

export async function getWorkout(): Promise<WorkoutExercise[]> {
  if (!apiIsConfigured) return [...local.workout];
  return (await request<Raw<WorkoutExercise, 'weight'>[]>('/api/workout')).map(toWorkout);
}

export async function addWorkoutExercise(
  input: Omit<WorkoutExercise, 'id'>,
): Promise<WorkoutExercise> {
  if (!apiIsConfigured) {
    const ex: WorkoutExercise = { ...input, id: nextId(local.workout) };
    local.workout = [...local.workout, ex];
    return ex;
  }
  return toWorkout(
    await request<Raw<WorkoutExercise, 'weight'>>('/api/workout', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  );
}

export async function updateWorkoutExercise(
  id: number,
  patch: Partial<WorkoutExercise>,
): Promise<WorkoutExercise> {
  if (!apiIsConfigured) {
    local.workout = local.workout.map((e) => (e.id === id ? { ...e, ...patch } : e));
    return local.workout.find((e) => e.id === id)!;
  }
  return toWorkout(
    await request<Raw<WorkoutExercise, 'weight'>>(`/api/workout/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  );
}

export async function deleteWorkoutExercise(id: number): Promise<void> {
  if (!apiIsConfigured) {
    local.workout = local.workout.filter((e) => e.id !== id);
    return;
  }
  await request(`/api/workout/${id}`, { method: 'DELETE' });
}

// -------------------------------------------------------------------- perfis
export async function getProfiles(): Promise<Profile[]> {
  if (!apiIsConfigured) return [{ id: 1, name: 'Offline' }];
  return request<Profile[]>('/api/profiles');
}

export async function createProfile(name: string, password: string): Promise<Profile> {
  return request<Profile>('/api/profiles', {
    method: 'POST',
    body: JSON.stringify({ name, password }),
  });
}

export async function login(
  name: string,
  password: string,
): Promise<{ token: string; profile: Profile }> {
  return request<{ token: string; profile: Profile }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ name, password }),
  });
}

export async function logout(): Promise<void> {
  await request('/api/auth/logout', { method: 'POST' }).catch(() => {});
}

// ------------------------------------------------------------------ entradas
const toIncome = (row: Raw<Income, 'amount'>): Income => ({
  ...row,
  amount: typeof row.amount === 'string' ? parseFloat(row.amount) : row.amount,
});

export async function getIncomes(mes?: string): Promise<Income[]> {
  if (!apiIsConfigured) return [...local.incomes];
  const q = mes ? `?mes=${mes}` : '';
  return (await request<Raw<Income, 'amount'>[]>(`/api/incomes${q}`)).map(toIncome);
}

async function createIncomeSemAviso(input: Omit<Income, 'id'>): Promise<Income> {
  if (!apiIsConfigured) {
    const inc: Income = { ...input, id: nextId(local.incomes) };
    local.incomes = [inc, ...local.incomes];
    return inc;
  }
  return toIncome(
    await request<Raw<Income, 'amount'>>('/api/incomes', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  );
}

export async function deleteIncome(id: number): Promise<void> {
  if (!apiIsConfigured) {
    local.incomes = local.incomes.filter((i) => i.id !== id);
    return;
  }
  await request(`/api/incomes/${id}`, { method: 'DELETE' });
}

// ------------------------------------------------------------------- VA/VR
// Vale-alimentação e vale-refeição: crédito e gastos do cartão do vale. Fora
// do Saldo do mês (tabela própria no servidor).

export type Beneficio = 'VA' | 'VR';
export interface Vale {
  id: number;
  beneficio: Beneficio;
  tipo: 'credito' | 'gasto';
  desc: string;
  amount: number;
  date: string;
  category: string | null;
}
export interface Vales {
  saldo: Record<Beneficio, number>;
  itens: Vale[];
}

const toVale = (row: Raw<Vale, 'amount'>): Vale => ({ ...row, amount: Number(row.amount) });

export async function getVales(mes: string): Promise<Vales> {
  if (!apiIsConfigured) return { saldo: { VA: 0, VR: 0 }, itens: [] };
  const r = await request<{ saldo: Record<Beneficio, number>; itens: Raw<Vale, 'amount'>[] }>(`/api/vales?mes=${mes}`);
  return { saldo: r.saldo, itens: r.itens.map(toVale) };
}

async function criarValeSemAviso(input: Omit<Vale, 'id' | 'category'>): Promise<Vale> {
  return toVale(await request<Raw<Vale, 'amount'>>('/api/vales', { method: 'POST', body: JSON.stringify(input) }));
}

export async function editarVale(id: number, patch: Partial<Omit<Vale, 'id' | 'category'>>): Promise<Vale> {
  return toVale(await request<Raw<Vale, 'amount'>>(`/api/vales/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }));
}

export async function apagarVale(id: number): Promise<void> {
  await request(`/api/vales/${id}`, { method: 'DELETE' });
}

// ------------------------------------------------------------- foto de perfil
//
// Rota própria, fora das settings: elas são lidas em toda tela, e a imagem em
// base64 viajaria junto em cada leitura. Assim ela sai do banco uma vez só.

/** A foto do perfil em base64, ou null quando não há. */
export async function baixarAvatar(): Promise<string | null> {
  if (!apiIsConfigured) return null;
  try {
    const r = await request<{ data: string }>('/api/settings/avatar');
    return r?.data ?? null;
  } catch (e) {
    // 404 é resposta legítima ("este perfil não tem foto"), não falha.
    if (e instanceof Error && e.message.includes('404')) return null;
    throw e;
  }
}

export async function enviarAvatar(base64: string): Promise<void> {
  if (!apiIsConfigured) throw new Error('Configure a API pra guardar a foto.');
  await request('/api/settings/avatar', {
    method: 'PUT',
    body: JSON.stringify({ data: base64 }),
  });
}

export async function removerAvatar(): Promise<void> {
  if (!apiIsConfigured) return;
  await request('/api/settings/avatar', { method: 'DELETE' });
}

/** Nome da entrada que espelha o salário do perfil. */
export const DESC_SALARIO = 'Salário';

/**
 * Põe o salário do perfil no Financeiro como entrada mensal.
 *
 * Preencher o salário no Perfil e ele não aparecer nas entradas é pedir pra
 * digitar a mesma informação duas vezes — e depois viver com as duas se
 * desencontrando.
 *
 * É IDEMPOTENTE, e isso é o ponto: procura a entrada recorrente "Salário" em
 * vez de criar uma nova. Sem isso, cada toque em Salvar somaria outro salário
 * ao mês e o gráfico passaria a mostrar renda que não existe.
 *
 * Valor diferente de um salário que começou em mês ANTERIOR vira reajuste
 * (encerra a linha antiga, abre outra) em vez de PATCH: um PATCH reescreveria
 * os meses que já fecharam, fazendo parecer que você sempre ganhou o valor
 * novo.
 */
export async function definirSalarioMensal(valor: number): Promise<Income | null> {
  if (!apiIsConfigured || !(valor > 0)) return null;

  const mes = new Date().toISOString().slice(0, 7);
  const atuais = await getIncomes(mes);
  const alvo = DESC_SALARIO.toLowerCase();
  const salario = atuais.find((i) => i.recurring && i.desc.trim().toLowerCase() === alvo);

  if (!salario) {
    return createIncome({
      desc: DESC_SALARIO,
      amount: valor,
      date: `${mes}-01`,
      recurring: true,
      until: null,
    });
  }

  // Centavos: comparação exata em float diria "mudou" pra 3800 vs 3800.0000001.
  if (Math.abs(salario.amount - valor) < 0.005) return salario;

  if (salario.date.slice(0, 7) === mes) {
    return updateIncome(salario.id, { amount: valor });
  }

  const { nova } = await reajustarEntrada(salario.id, valor, mes);
  return nova;
}

// ------------------------------------------------------------- investimentos
const toInvestment = (row: Raw<Investment, 'amount'>): Investment => ({
  ...row,
  amount: typeof row.amount === 'string' ? parseFloat(row.amount) : row.amount,
  // O rendimento já vem calculado do servidor, em número: é lá que o CDI do
  // Banco Central é buscado e capitalizado dia a dia.
  rendimento: row.rendimento ?? null,
});

export async function getInvestments(): Promise<Investment[]> {
  if (!apiIsConfigured) return [...local.investments];
  return (await request<Raw<Investment, 'amount'>[]>('/api/investments')).map(toInvestment);
}

async function createInvestmentSemAviso(input: Omit<Investment, 'id'>): Promise<Investment> {
  if (!apiIsConfigured) {
    const inv: Investment = { ...input, id: nextId(local.investments) };
    local.investments = [inv, ...local.investments];
    return inv;
  }
  return toInvestment(
    await request<Raw<Investment, 'amount'>>('/api/investments', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  );
}

export async function deleteInvestment(id: number): Promise<void> {
  if (!apiIsConfigured) {
    local.investments = local.investments.filter((i) => i.id !== id);
    return;
  }
  await request(`/api/investments/${id}`, { method: 'DELETE' });
}

// -------------------------------------------------------------- patrimônio
const toAsset = (row: Raw<Asset, 'value'> & { debt: string | number | null }): Asset => ({
  ...row,
  value: typeof row.value === 'string' ? parseFloat(row.value) : row.value,
  debt: row.debt === null || row.debt === undefined
    ? null
    : typeof row.debt === 'string'
      ? parseFloat(row.debt)
      : row.debt,
  details: row.details ?? {},
});

export async function getAssets(): Promise<Asset[]> {
  if (!apiIsConfigured) return [...local.assets];
  return (await request<(Raw<Asset, 'value'> & { debt: string | null })[]>('/api/assets')).map(toAsset);
}

export async function createAsset(input: Omit<Asset, 'id'>): Promise<Asset> {
  if (!apiIsConfigured) {
    const a: Asset = { ...input, id: nextId(local.assets) };
    local.assets = [a, ...local.assets];
    return a;
  }
  return toAsset(
    await request<Raw<Asset, 'value'> & { debt: string | null }>('/api/assets', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  );
}

export async function updateAsset(id: number, patch: Partial<Asset>): Promise<Asset> {
  if (!apiIsConfigured) {
    local.assets = local.assets.map((a) => (a.id === id ? { ...a, ...patch } : a));
    return local.assets.find((a) => a.id === id)!;
  }
  return toAsset(
    await request<Raw<Asset, 'value'> & { debt: string | null }>(`/api/assets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  );
}

export async function deleteAsset(id: number): Promise<void> {
  if (!apiIsConfigured) {
    local.assets = local.assets.filter((a) => a.id !== id);
    return;
  }
  await request(`/api/assets/${id}`, { method: 'DELETE' });
}

// ------------------------------------------------------------------- compras
const toShopping = (row: Raw<ShoppingItem, 'qty'> & { price: string | number | null }): ShoppingItem => ({
  ...row,
  qty: typeof row.qty === 'string' ? parseFloat(row.qty) : row.qty,
  price: row.price === null || row.price === undefined
    ? null
    : typeof row.price === 'string' ? parseFloat(row.price) : row.price,
});

export async function getShoppingList(): Promise<ShoppingItem[]> {
  if (!apiIsConfigured) return [...local.shopping];
  return (await request<(Raw<ShoppingItem, 'qty'> & { price: string | null })[]>('/api/shopping')).map(toShopping);
}

export async function createShoppingItem(
  input: Pick<ShoppingItem, 'name' | 'qty' | 'unit'>,
): Promise<ShoppingItem> {
  if (!apiIsConfigured) {
    const it: ShoppingItem = { ...input, id: nextId(local.shopping), checked: false, price: null, brand: null };
    local.shopping = [...local.shopping, it];
    return it;
  }
  return toShopping(
    await request<Raw<ShoppingItem, 'qty'> & { price: string | null }>('/api/shopping', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  );
}

export async function updateShoppingItem(id: number, patch: Partial<ShoppingItem>): Promise<ShoppingItem> {
  if (!apiIsConfigured) {
    local.shopping = local.shopping.map((i) => (i.id === id ? { ...i, ...patch } : i));
    return local.shopping.find((i) => i.id === id)!;
  }
  return toShopping(
    await request<Raw<ShoppingItem, 'qty'> & { price: string | null }>(`/api/shopping/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  );
}

export async function deleteShoppingItem(id: number): Promise<void> {
  if (!apiIsConfigured) {
    local.shopping = local.shopping.filter((i) => i.id !== id);
    return;
  }
  await request(`/api/shopping/${id}`, { method: 'DELETE' });
}

// ------------------------------------------------------------------ wishlist
const toWish = (w: Wish & { options: (WishOption & { price: string | number | null })[] }): Wish => ({
  ...w,
  options: (w.options ?? []).map((o) => ({
    ...o,
    price: o.price === null || o.price === undefined
      ? null
      : typeof o.price === 'string' ? parseFloat(o.price) : o.price,
  })),
});

export async function getWishes(): Promise<Wish[]> {
  if (!apiIsConfigured) return [...local.wishes];
  return (await request<Wish[]>('/api/wishes')).map(toWish as never);
}

export async function createWish(title: string): Promise<Wish> {
  if (!apiIsConfigured) {
    const w: Wish = { id: nextId(local.wishes), title, note: null, bought: false, options: [] };
    local.wishes = [w, ...local.wishes];
    return w;
  }
  return toWish(await request<never>('/api/wishes', { method: 'POST', body: JSON.stringify({ title }) }));
}

export async function updateWish(id: number, patch: Partial<Wish>): Promise<void> {
  if (!apiIsConfigured) {
    local.wishes = local.wishes.map((w) => (w.id === id ? { ...w, ...patch } : w));
    return;
  }
  await request(`/api/wishes/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
}

export async function deleteWish(id: number): Promise<void> {
  if (!apiIsConfigured) {
    local.wishes = local.wishes.filter((w) => w.id !== id);
    return;
  }
  await request(`/api/wishes/${id}`, { method: 'DELETE' });
}

export async function addWishOption(
  wishId: number,
  input: { url: string | null; price: number | null; description: string | null },
): Promise<void> {
  if (!apiIsConfigured) return;
  await request(`/api/wishes/${wishId}`, { method: 'POST', body: JSON.stringify(input) });
}

export async function deleteWishOption(id: number): Promise<void> {
  if (!apiIsConfigured) return;
  await request(`/api/wishes/options/${id}`, { method: 'DELETE' });
}

/** Versão publicada do APK, pra tela de Perfil oferecer a atualização. */
export async function getAppVersion(): Promise<{ version: string; url: string; notes: string }> {
  return request('/api/app/version');
}

/** N últimos meses de uma vez — evita uma ida à rede por troca de mês. */
export async function getResumoMensal(meses = 6): Promise<
  { mes: string; entradas: number; saidas: number; saldo: number; previsto?: boolean }[]
> {
  if (!apiIsConfigured) return [];
  return request(`/api/financeiro/resumo?meses=${meses}`);
}

// ------------------------------------------------------- treinos registrados
export async function getWorkoutLogs(desde?: string): Promise<WorkoutLog[]> {
  if (!apiIsConfigured) return [...local.workoutLogs];
  const q = desde ? `?desde=${desde}` : '';
  return request<WorkoutLog[]>(`/api/workout/logs${q}`);
}

async function registrarTreinoSemAviso(
  day: string,
  date?: string,
  note?: string,
): Promise<WorkoutLog> {
  if (!apiIsConfigured) {
    const l: WorkoutLog = {
      id: nextId(local.workoutLogs),
      day: day as WorkoutLog['day'],
      date: date ?? new Date().toISOString().slice(0, 10),
      note: note ?? null,
    };
    local.workoutLogs = [l, ...local.workoutLogs];
    return l;
  }
  return request<WorkoutLog>('/api/workout/logs', {
    method: 'POST',
    body: JSON.stringify({ day, ...(date ? { date } : {}), ...(note ? { note } : {}) }),
  });
}

export async function apagarTreino(id: number): Promise<void> {
  if (!apiIsConfigured) {
    local.workoutLogs = local.workoutLogs.filter((l) => l.id !== id);
    return;
  }
  await request(`/api/workout/logs/${id}`, { method: 'DELETE' });
}

export async function updateExpense(id: number, patch: Partial<Expense>): Promise<Expense> {
  if (!apiIsConfigured) {
    local.expenses = local.expenses.map((e) => (e.id === id ? { ...e, ...patch } : e));
    return local.expenses.find((e) => e.id === id)!;
  }
  return toExpense(
    await request<Raw<Expense, 'amount'>>(`/api/expenses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  );
}

export async function updateIncome(id: number, patch: Partial<Income>): Promise<Income> {
  if (!apiIsConfigured) {
    local.incomes = local.incomes.map((i) => (i.id === id ? { ...i, ...patch } : i));
    return local.incomes.find((i) => i.id === id)!;
  }
  return toIncome(
    await request<Raw<Income, 'amount'>>(`/api/incomes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  );
}

export async function updateInvestment(id: number, patch: Partial<Investment>): Promise<Investment> {
  if (!apiIsConfigured) {
    local.investments = local.investments.map((i) => (i.id === id ? { ...i, ...patch } : i));
    return local.investments.find((i) => i.id === id)!;
  }
  return toInvestment(
    await request<Raw<Investment, 'amount'>>(`/api/investments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  );
}

// --------------------------------------------------------------- nota fiscal
// A consulta sai do SERVIDOR (o celular só manda a URL do QR): o parser da
// SEFAZ pode ser corrigido com um deploy, sem ninguém reinstalar o app.
export async function consultarNota(url: string): Promise<NotaFiscal> {
  if (!apiIsConfigured) throw new Error('Configure a API pra ler notas fiscais.');
  return request<NotaFiscal>('/api/nfce', {
    method: 'POST',
    body: JSON.stringify({ url }),
  });
}

/** Grava a nota no histórico — é isso que dá memória à comparação de preços. */
export async function salvarCompra(
  nota: NotaFiscal,
  /** Data do lançamento no Financeiro; por padrão, a emissão da nota. */
  date?: string,
): Promise<{
  compra: Compra;
  insights: InsightPreco[];
  /** O gasto lançado no mês a partir do total da nota. */
  gasto: { id: number; desc: string; amount: string; date: string } | null;
  repetida?: boolean;
}> {
  if (!apiIsConfigured) throw new Error('Configure a API pra guardar compras.');
  return request('/api/purchases', {
    method: 'POST',
    body: JSON.stringify(date ? { ...nota, date } : nota),
  });
}

export async function getCompras(): Promise<Compra[]> {
  if (!apiIsConfigured) return [];
  return request<Compra[]>('/api/purchases');
}

/**
 * Muda uma entrada recorrente a partir de um mês, preservando o passado.
 *
 * Um PATCH no valor reescreveria a história: a linha é projetada em todo mês
 * desde a data dela. Aqui a antiga é encerrada e uma nova começa — cada mês
 * guarda o que de fato entrou nele. `amount: 0` só encerra (perdeu a renda).
 */
export async function reajustarEntrada(
  id: number,
  amount: number,
  desde: string,
): Promise<{ encerrada: Income; nova: Income | null }> {
  if (!apiIsConfigured) throw new Error('Configure a API pra reajustar entradas.');
  return request(`/api/incomes/${id}/reajuste`, {
    method: 'POST',
    body: JSON.stringify({ amount, desde }),
  });
}

/**
 * Troca o id_token do Google por uma sessão nossa.
 *
 * Quem valida o token é o servidor — o app só transporta. Confiar no celular
 * pra dizer quem é o dono da conta seria confiar em quem está do lado de fora.
 */
export async function loginComGoogle(
  idToken: string,
): Promise<{ token: string; profile: Profile }> {
  return request<{ token: string; profile: Profile }>('/api/auth/google', {
    method: 'POST',
    body: JSON.stringify({ idToken }),
  });
}

/**
 * Troca a senha do perfil.
 *
 * Exige a senha atual mesmo já havendo sessão: quem pega o celular destravado
 * herda a sessão, mas não sabe a senha — e sem essa confirmação tomaria a conta
 * trocando a senha. Do lado do servidor, a troca derruba as sessões dos outros
 * aparelhos.
 */
/** Apaga o perfil logado e tudo que é dele. Sem volta. */
export async function excluirConta(): Promise<void> {
  await request('/api/conta', { method: 'DELETE', body: JSON.stringify({ confirmar: 'EXCLUIR' }) });
}

export async function trocarSenha(atual: string, nova: string): Promise<void> {
  if (!apiIsConfigured) throw new Error('Configure a API pra trocar a senha.');
  await request('/api/auth/senha', {
    method: 'POST',
    body: JSON.stringify({ atual, nova }),
  });
}

/**
 * Já existe algum perfil? É tudo o que a tela de login precisa saber antes de
 * alguém entrar — e é de propósito que ela não receba mais que isso.
 *
 * Antes ela buscava a lista inteira de perfis, então qualquer um com a chave do
 * aplicativo (que viaja dentro do APK) recebia os NOMES de todos. Um booleano
 * responde a mesma pergunta sem entregar quem são.
 */
export async function algumPerfilExiste(): Promise<boolean> {
  if (!apiIsConfigured) return true;
  const { existe } = await request<{ existe: boolean }>('/api/auth/existe');
  return existe;
}

/**
 * Lança uma compra parcelada: um gasto por vencimento, de uma vez só.
 *
 * `valor` é o de CADA parcela, não o total — é assim que se fala ("quatro de
 * 155,69") e é assim que vem na fatura.
 */
async function criarParceladoSemAviso(input: {
  desc: string;
  valor: number;
  parcelas: number;
  atual?: number;
  periodo?: 'mensal' | 'quinzenal' | 'semanal';
  primeiraData?: string;
}): Promise<{ parcelas: Expense[]; total: number }> {
  if (!apiIsConfigured) throw new Error('Configure a API pra lançar parcelado.');
  return request('/api/expenses/parcelado', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export interface DetalheCategorias {
  categorias: { categoria: string; total: number; itens: number }[];
  dias: { data: string; total: number }[];
  total: number;
}

/** Quanto foi em cada categoria e em cada dia do mês. */
export async function getCategorias(mes?: string): Promise<DetalheCategorias> {
  if (!apiIsConfigured) return { categorias: [], dias: [], total: 0 };
  const q = mes ? `?mes=${mes}` : '';
  return request<DetalheCategorias>(`/api/financeiro/categorias${q}`);
}

// -------------------------------------------------------------------- contador
// Medições do contador da Rotina. O resumo (média, melhor) sai de
// `resumir` em lib/contador.ts — o servidor só guarda e devolve.

export async function getTimings(): Promise<Registro[]> {
  if (!apiIsConfigured) return [...local.timings];
  return request<Registro[]>('/api/timings');
}

export async function createTiming(input: Omit<Registro, 'id'>): Promise<Registro> {
  if (!apiIsConfigured) {
    const novo: Registro = { ...input, id: nextId(local.timings) };
    local.timings = [novo, ...local.timings];
    return novo;
  }
  return request<Registro>('/api/timings', { method: 'POST', body: JSON.stringify(input) });
}

/** Editar uma medição: nome, tempo, meio ou os trechos (o total vira a soma). */
export async function updateTiming(
  id: number,
  patch: Partial<Pick<Registro, 'label' | 'millis' | 'mode' | 'segments'>>,
): Promise<Registro> {
  if (!apiIsConfigured) {
    const atual = local.timings.find((t) => t.id === id)!;
    const novo = { ...atual, ...patch };
    local.timings = local.timings.map((t) => (t.id === id ? novo : t));
    return novo;
  }
  return request<Registro>(`/api/timings/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
}

export async function deleteTiming(id: number): Promise<void> {
  if (!apiIsConfigured) {
    local.timings = local.timings.filter((t) => t.id !== id);
    return;
  }
  await request(`/api/timings/${id}`, { method: 'DELETE' });
}

// -------------------------------------------------------------------- feriados
// O local do perfil e os feriados dele. Estaduais e municipais vêm do
// servidor (a base pesa ~300 KB e não precisa viajar em cada atualização).

export async function getLocal(): Promise<Local | null> {
  if (!apiIsConfigured) return local.local;
  return request<Local | null>('/api/local');
}

/** Troca a cidade, liga/desliga a flag de feriados, ou os dois. */
export async function salvarLocal(input: { ibge?: number; feriados?: boolean }): Promise<Local> {
  if (!apiIsConfigured) {
    const base = local.local ?? { uf: 'SP', ibge: 0, cidade: 'Exemplo', feriados: true };
    local.local = { ...base, ...input };
    return local.local;
  }
  return request<Local>('/api/local', { method: 'PUT', body: JSON.stringify(input) });
}

export async function buscarCidades(texto: string): Promise<Cidade[]> {
  if (!apiIsConfigured) return [];
  return request<Cidade[]>(`/api/local/cidades?q=${encodeURIComponent(texto)}`);
}

export async function getFeriados(de: string, ate: string): Promise<Feriado[]> {
  if (!apiIsConfigured) return [];
  return request<Feriado[]>(`/api/feriados?de=${de}&ate=${ate}`);
}

// -------------------------------------------------------------------- relógio
// Parear o relógio: o celular gera o código; o relógio troca por uma sessão
// restrita do mesmo perfil (api/src/lib/relogio.ts diz o que ela pode).

export async function gerarCodigoDoRelogio(): Promise<{ codigo: string; expiraEm: string }> {
  return request('/api/relogio/codigo', { method: 'POST', body: '{}' });
}

export async function getRelogios(): Promise<{ desde: string }[]> {
  if (!apiIsConfigured) return [];
  return request('/api/relogio');
}

export async function desconectarRelogios(): Promise<void> {
  await request('/api/relogio', { method: 'DELETE' });
}

// ---------------------------------------------------------------------- amigos
// Só existe com servidor: amizade é entre perfis, e sem API não há outros.

export async function getAmigos(): Promise<Amigos> {
  return request<Amigos>('/api/amigos');
}

export async function pedirAmizade(codigo: string): Promise<{ status: 'pendente' | 'aceita' }> {
  return request('/api/amigos', { method: 'POST', body: JSON.stringify({ codigo }) });
}

export async function aceitarAmizade(amizadeId: number): Promise<void> {
  await request(`/api/amigos/${amizadeId}`, { method: 'PATCH', body: JSON.stringify({ acao: 'aceitar' }) });
}

/** Recusa, cancela ou desfaz — serve pros três. */
export async function desfazerAmizade(amizadeId: number): Promise<void> {
  await request(`/api/amigos/${amizadeId}`, { method: 'DELETE' });
}

export async function salvarCompartilho(patch: Partial<Compartilho>): Promise<Compartilho> {
  return request<Compartilho>('/api/amigos/compartilho', { method: 'PUT', body: JSON.stringify(patch) });
}

export async function getNovidadesDeAmigos(): Promise<{
  pedidos: number;
  mensagens: { perfilId: number; ultimoId: number }[];
}> {
  if (!apiIsConfigured) return { pedidos: 0, mensagens: [] };
  return request('/api/amigos/novidades');
}

export async function getFeedDeAmigos(): Promise<TreinoDeAmigo[]> {
  return request<TreinoDeAmigo[]>('/api/amigos/feed');
}

export async function getPerfilDeAmigo(perfilId: number): Promise<PerfilDeAmigo> {
  return request<PerfilDeAmigo>(`/api/amigos/perfil/${perfilId}`);
}

export async function getConversa(perfilId: number, depois?: number): Promise<Mensagem[]> {
  return request<Mensagem[]>(`/api/amigos/conversa/${perfilId}${depois ? `?depois=${depois}` : ''}`);
}

export async function enviarMensagem(perfilId: number, text: string): Promise<Mensagem> {
  return request<Mensagem>(`/api/amigos/conversa/${perfilId}`, { method: 'POST', body: JSON.stringify({ text }) });
}

// ------------------------------------------------------------- aviso na barra
// Criou alguma coisa: a barra de abas solta a gota com "+1" em cima da aba
// onde ela foi parar (components/GotaNaBarra.tsx). Fica aqui, no salvar, pra
// valer em toda tela sem cada uma lembrar de avisar.
function comAviso<A extends unknown[], R>(fn: (...a: A) => Promise<R>, aba: AbaDaBarra) {
  return async (...a: A): Promise<R> => {
    const r = await fn(...a);
    avisarNaBarra(aba);
    return r;
  };
}

export const createTask = comAviso(createTaskSemAviso, 'Tarefas');
export const createEvent = comAviso(createEventSemAviso, 'Tarefas');
export const createNote = comAviso(createNoteSemAviso, 'Tarefas');
export const createExpense = comAviso(createExpenseSemAviso, 'Financeiro');
export const createIncome = comAviso(createIncomeSemAviso, 'Financeiro');
export const createInvestment = comAviso(createInvestmentSemAviso, 'Financeiro');
export const criarParcelado = comAviso(criarParceladoSemAviso, 'Financeiro');
export const registrarTreino = comAviso(registrarTreinoSemAviso, 'Treino');
export const criarVale = comAviso(criarValeSemAviso, 'Financeiro');

// Notificações do banco (Nubank) que o leitor do celular repassou e o
// servidor NÃO soube ler — aparecem no Financeiro pra classificar depois.
export interface NotificacaoNaoLida {
  id: number;
  app: string;
  titulo: string;
  texto: string;
  quando: string;
}

export async function notificacoesNaoLidas(): Promise<NotificacaoNaoLida[]> {
  if (!apiIsConfigured) return [];
  return request('/api/banco/notificacoes');
}

/** As últimas notificações do banco que chegaram no servidor, e o destino de cada uma. */
export interface NotificacaoRecebida {
  id: number;
  /** Pacote do app do banco ("com.nu.production"). */
  app: string;
  titulo: string;
  texto: string;
  quando: string;
  status: 'lancada' | 'ignorada' | 'nao_lida' | 'descartada';
}

export async function notificacoesRecebidas(): Promise<NotificacaoRecebida[]> {
  if (!apiIsConfigured) return [];
  return request('/api/banco/notificacoes?todas=1');
}

export async function descartarNotificacao(id: number): Promise<void> {
  await request(`/api/banco/notificacoes/${id}`, { method: 'DELETE' });
}

/** Link de 10 min pro arquivo do resumo do mês (abre no navegador). */
export async function exportarResumo(mes: string, formato: 'pdf' | 'html'): Promise<{ url: string; nome: string }> {
  if (!apiIsConfigured) throw new Error('Sem servidor configurado.');
  return request('/api/financeiro/exportar', { method: 'POST', body: JSON.stringify({ mes, formato }) });
}

// "Avaliar o app" (Perfil).
export async function getAvaliacao(): Promise<{ estrelas: number; comentario: string } | null> {
  if (!apiIsConfigured) return null;
  return request('/api/avaliacao');
}

export async function salvarAvaliacao(estrelas: number, comentario: string): Promise<void> {
  await request('/api/avaliacao', { method: 'PUT', body: JSON.stringify({ estrelas, comentario }) });
}

// -------------------------------------------------------------------- lugares
// Sem categoria: gastos e produtos das notas que ficaram sem categoria, com a
// sugestão das regras de hoje; o POST classifica o que já dá (só preenche).
export interface SemCategoria {
  gastos: { id: number; desc: string; valor: number; date: string; sugestao: string | null }[];
  produtos: { descricao: string; vezes: number; sugestao: string | null }[];
}
export async function getSemCategoria(): Promise<SemCategoria> {
  if (!apiIsConfigured) return { gastos: [], produtos: [] };
  return request<SemCategoria>('/api/financeiro/sem-categoria');
}
export async function classificarSemCategoria(): Promise<{ gastos: number; produtos: number }> {
  return request('/api/financeiro/sem-categoria', { method: 'POST', body: '{}' });
}

// Casa, Trabalho, Faculdade… (o Contador fecha a medição sozinho ao chegar).

export async function getLugares(): Promise<Lugar[]> {
  if (!apiIsConfigured) return [];
  return request<Lugar[]>('/api/lugares');
}

export async function criarLugar(l: Omit<Lugar, 'id'>): Promise<Lugar> {
  return request<Lugar>('/api/lugares', { method: 'POST', body: JSON.stringify(l) });
}

export async function atualizarLugar(id: number, patch: Partial<Omit<Lugar, 'id'>>): Promise<Lugar> {
  return request<Lugar>(`/api/lugares/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
}

export async function apagarLugar(id: number): Promise<void> {
  await request(`/api/lugares/${id}`, { method: 'DELETE' });
}

/** Um resultado da busca de endereço ("fatec mogi das cruzes"). */
export interface EnderecoAchado {
  nome: string;
  detalhe: string;
  lat: number;
  lng: number;
  /** O mapa não tem o número: o ponto é o da rua (dá pra tocar no ponto exato). */
  aproximado?: boolean;
}

export async function buscarEndereco(q: string, perto?: { lat: number; lng: number } | null): Promise<EnderecoAchado[]> {
  if (!apiIsConfigured) return [];
  const foco = perto ? `&lat=${perto.lat.toFixed(4)}&lng=${perto.lng.toFixed(4)}` : '';
  return request<EnderecoAchado[]>(`/api/lugares/buscar?q=${encodeURIComponent(q)}${foco}`);
}

/** O caminho gravado de cada medição (só as que têm). */
export async function getTrajetos(ids: number[]): Promise<{ id: number; path: [number, number][] }[]> {
  if (!apiIsConfigured || !ids.length) return [];
  return request(`/api/timings/trajetos?ids=${ids.slice(0, 200).join(',')}`);
}

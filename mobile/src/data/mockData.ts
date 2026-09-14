import { AppEvent, Expense, Habit, Note, Settings, Task } from './types';

// Dados de exemplo — usados só enquanto EXPO_PUBLIC_API_URL não estiver configurada,
// pra conseguir mexer nas telas sem depender do banco.

export const mockTasks: Task[] = [
  { id: 1, title: 'Consolidar base Scanntech — Farol Sellout', category: 'trabalho', dueDate: '2026-09-12', done: false },
  { id: 2, title: 'Revisar DQ do Nielsen Market Track', category: 'trabalho', dueDate: '2026-09-14', done: false },
  { id: 3, title: 'Exercício lista 3 — Estrutura de Dados', category: 'faculdade', dueDate: '2026-09-14', done: false },
  { id: 4, title: 'Enviar atestado de matrícula', category: 'faculdade', dueDate: '2026-09-18', done: true },
  { id: 5, title: 'Pagar mensalidade da academia', category: 'pessoal', dueDate: '2026-09-12', done: false },
  { id: 6, title: 'Treino de costas', category: 'academia', dueDate: '2026-09-14', done: false },
];

export const mockHabits: Habit[] = [
  { id: 'academia', name: 'Academia', days: [false, true, true, true, true, true, false] },
  { id: 'estudo', name: 'Estudar 1h', days: [false, true, false, true, false, true, false] },
  { id: 'leitura', name: 'Ler 20 páginas', days: [true, true, true, true, true, true, true] },
  { id: 'agua', name: 'Beber 3L de água', days: [true, true, true, true, true, true, true] },
];

export const mockEvents: AppEvent[] = [
  { id: 1, title: 'Reunião semanal — Farol', type: 'reuniao', date: '2026-09-14', time: '14:00' },
  { id: 2, title: 'Prova de Estrutura de Dados', type: 'prova', date: '2026-09-17', time: '19:00' },
  { id: 3, title: 'Entrega do trabalho de Banco', type: 'entrega', date: '2026-09-22', time: null },
  { id: 4, title: 'Aniversário da Ana', type: 'pessoal', date: '2026-09-25', time: null },
];

export const mockNotes: Note[] = [
  {
    id: 1,
    title: 'Ideias pro Farol Sellout',
    category: 'trabalho',
    content: 'Cruzar a base de sellout com o cadastro de lojas antes de subir pro Power BI. Checar duplicidade de EAN.',
    updatedAt: '2026-09-13T10:20:00.000Z',
  },
  {
    id: 2,
    title: 'Resumo — árvores B',
    category: 'faculdade',
    content: 'Ordem m: cada nó tem no máximo m filhos e no mínimo ceil(m/2). Todas as folhas no mesmo nível.',
    updatedAt: '2026-09-11T22:05:00.000Z',
  },
];

export const mockExpenses: Expense[] = [
  { id: 1, desc: 'Aluguel', amount: 1200, type: 'fixo', date: '2026-09-05', recurring: true },
  { id: 2, desc: 'Internet', amount: 110, type: 'fixo', date: '2026-09-08', recurring: true },
  { id: 3, desc: 'Mercado', amount: 430.5, type: 'variavel', date: '2026-09-10', recurring: false },
  { id: 4, desc: 'Uber', amount: 86.4, type: 'variavel', date: '2026-09-12', recurring: false },
];

export const mockSettings: Settings = { monthlyBudget: 2500, displayName: 'Gastão Victor' };

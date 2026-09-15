import { AppEvent, Expense, Habit, Note, Settings, Task } from './types';

// Vazio de propósito.
//
// Aqui existiam dados de exemplo (aluguel, mercado, tarefas e eventos
// inventados). Eles vazaram pro banco real e fizeram o app mostrar contas que
// o Gastão não tem. Dado fictício e dado real na mesma base não se distinguem
// depois — então não tem mais fixture nenhuma.
//
// Sem EXPO_PUBLIC_API_URL, o app agora abre vazio e mostra os estados de
// "nada aqui ainda", que é a verdade, em vez de encenar conteúdo.

export const mockTasks: Task[] = [];
export const mockHabits: Habit[] = [];
export const mockEvents: AppEvent[] = [];
export const mockNotes: Note[] = [];
export const mockExpenses: Expense[] = [];
export const mockSettings: Settings = {
  monthlyBudget: 0,
  displayName: '',
  avatarUri: null,
  accentColor: null,
  theme: 'escuro',
};

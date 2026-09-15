import type { NavigatorScreenParams } from '@react-navigation/native';

// As 4 seções de uso diário ficam no tab bar; o resto entra em "Mais".
export type MaisStackParamList = {
  MaisHome: undefined;
  Compras: undefined;
  LeitorNota: undefined;
  Wishlist: undefined;
  Calendario: undefined;
  Notas: undefined;
  Perfil: undefined;
};

// A aba Rotina virou stack: hábitos -> treino -> banco de exercícios.
export type RotinaStackParamList = {
  RotinaHome: undefined;
  Treino: undefined;
  BancoExercicios: { day: import('../data/types').WorkoutDay };
};

export type FinanceiroStackParamList = {
  FinanceiroHome: undefined;
  Patrimonio: undefined;
  // O leitor de nota mora nas DUAS abas de propósito: escanear cupom é tanto
  // "lançar um gasto" quanto "abastecer o histórico de compras".
  LeitorNota: undefined;
};

export type RootTabParamList = {
  Home: undefined;
  Tarefas: { filtro?: 'hoje' | 'atrasadas' } | undefined;
  Rotina: NavigatorScreenParams<RotinaStackParamList>;
  Financeiro: NavigatorScreenParams<FinanceiroStackParamList>;
  Mais: NavigatorScreenParams<MaisStackParamList>;
};

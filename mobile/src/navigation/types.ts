import type { NavigatorScreenParams } from '@react-navigation/native';

// As 4 seções de uso diário ficam no tab bar; o resto entra em "Mais".
export type MaisStackParamList = {
  MaisHome: undefined;
  Compras: undefined;
  LeitorNota: undefined;
  Wishlist: undefined;
  Calendario: undefined;
  Notas: undefined;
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
  /** Gráfico em tela cheia, com o detalhe por dia e por categoria. */
  Grafico: { mes?: string } | undefined;
};

// O Perfil fica ACIMA das abas, não dentro de uma.
//
// Ele morava na aba "Mais" só pra ser alcançável. Como o avatar abre o Perfil
// de qualquer tela, a aba Mais ficava estacionada nele: tocar em "Mais"
// reabria o Perfil e o menu sumia. Uma tela que se alcança de toda parte não
// pertence a aba nenhuma.
export type RootStackParamList = {
  Tabs: undefined;
  Perfil: undefined;
};

export type RootTabParamList = {
  Home: undefined;
  Tarefas: { filtro?: 'hoje' | 'atrasadas' } | undefined;
  Rotina: NavigatorScreenParams<RotinaStackParamList>;
  Financeiro: NavigatorScreenParams<FinanceiroStackParamList>;
  Mais: NavigatorScreenParams<MaisStackParamList>;
};

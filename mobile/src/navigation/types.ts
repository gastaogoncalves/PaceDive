import type { NavigatorScreenParams } from '@react-navigation/native';

// A aba "Mais" acabou.
//
// Ela era um armário: cinco coisas sem relação entre si, guardadas juntas por
// não pertencerem a nenhuma das outras abas. Cada uma foi pra onde de fato
// pertence — calendário é prazo (Tarefas), lista de compras e cupom são
// dinheiro (Financeiro) — e sobrou uma aba de Notas, que é uma seção de
// verdade e não um resto.

// Tarefas virou pilha: a lista e o calendário são a MESMA informação em duas
// formas. Prazo é tarefa com data, e ter um calendário numa aba separada
// obrigava a lembrar em qual das duas você tinha anotado.
//
// 2.61.0 (pedido do dono): a aba virou "Agenda" — calendário de 2 semanas que
// abre pro mês, e embaixo Tarefas | Notas (a aba Notas saiu da barra).
export type TarefasStackParamList = {
  /** `aba`: qual lista vem aberta embaixo do calendário. */
  TarefasHome: { aba?: 'tarefas' | 'notas' | 'calendario' } | undefined;
  /** O mês inteiro (o "Ver o mês" da Agenda), com voltar. */
  Calendario: { novo?: boolean } | undefined;
};

// A aba Rotina virou stack: hábitos -> treino -> banco de exercícios.
export type RotinaStackParamList = {
  /** Subabas: Hábitos · Contador. */
  RotinaHome: { aba?: 'habitos' | 'contador' } | undefined;
  /** Casa, Trabalho, Faculdade… (o Contador fecha a medição ao chegar). */
  Lugares: undefined;
};

// O Treino ganhou a 5ª aba (2.61.0, pedido do dono), no lugar das Notas.
export type TreinoStackParamList = {
  TreinoHome: undefined;
  BancoExercicios: { day: import('../data/types').WorkoutDay };
};

export type FinanceiroStackParamList = {
  /** Subabas: Mês · Investimentos · Compras (mercado e wishlist). */
  FinanceiroHome: { aba?: 'mes' | 'investimentos' | 'compras' } | undefined;
  Patrimonio: undefined;
  Compras: undefined;
  LeitorNota: undefined;
  /** O que você quer comprar — intenção de gasto, então mora no dinheiro. */
  Wishlist: undefined;
  /** Gráfico em tela cheia, com o detalhe por dia e por categoria. */
  Grafico: { mes?: string } | undefined;
  /** Gastos e produtos sem categoria: o que dá pra classificar e o que falta mapear. */
  SemCategoria: undefined;
  /** As notas lidas pelo QR, com busca de produto em todas. */
  ComprasFeitas: undefined;
  /** Uma nota, produto por produto; `busca` já vem preenchida quando se chega por ela. */
  Compra: { id: number; busca?: string };
};

// O Perfil fica ACIMA das abas, não dentro de uma.
//
// Ele morava na aba "Mais" só pra ser alcançável. Como o avatar abre o Perfil
// de qualquer tela, a aba Mais ficava estacionada nele: tocar em "Mais"
// reabria o Perfil e o menu sumia. Uma tela que se alcança de toda parte não
// pertence a aba nenhuma.
export type RootStackParamList = {
  Tabs: NavigatorScreenParams<RootTabParamList> | undefined;
  Perfil: undefined;
  // Subtelas do Perfil (pedido do dono: tudo separado, não numa tela só).
  Personalizacao: undefined;
  Configuracoes: undefined;
  /** Configurações → Lançamento automático: o leitor de notificações do banco está lendo? */
  LancamentoAutomatico: undefined;
  Sobre: undefined;
  Avaliar: undefined;
  // O hub de amigos (Perfil → Amigos), o perfil de um amigo e a conversa.
  Amigos: undefined;
  Amigo: { perfilId: number; nome: string; amizadeId: number };
  Conversa: { perfilId: number; nome: string };
  /**
   * Histórico de uma rota de ida e volta ("Casa ⇄ Faculdade"). `origem` é o
   * retângulo do card tocado: a tela nasce dele (card que vira tela).
   */
  Rota: { id: string; origem: { x: number; y: number; largura: number; altura: number } | null };
};

export type RootTabParamList = {
  Home: undefined;
  // `| undefined`: tocar na aba (ou `navigate('Tarefas')`) abre a raiz dela.
  Tarefas: NavigatorScreenParams<TarefasStackParamList> | undefined;
  Rotina: NavigatorScreenParams<RotinaStackParamList> | undefined;
  Financeiro: NavigatorScreenParams<FinanceiroStackParamList> | undefined;
  Treino: NavigatorScreenParams<TreinoStackParamList> | undefined;
};

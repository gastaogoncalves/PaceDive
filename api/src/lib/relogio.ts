// O que a sessão do RELÓGIO pode fazer.
//
// O relógio é pra consultar e marcar (pedido do dono): ver o dia, o treino,
// as notas, o saldo; marcar tarefa feita e registrar o treino. Nada de criar
// gasto, trocar senha, gerar outro código de relógio. Lista fechada: rota que
// não está aqui responde 403 pra sessão de relógio, mesmo que exista — assim
// uma rota nova nasce proibida pro relógio até alguém decidir o contrário.
//
// Função pura: o teste (`relogio.test.ts`) confere a lista sem banco.

type Regra = [metodo: string, caminho: RegExp];

const PERMITIDO: Regra[] = [
  ['GET', /^\/api\/settings$/],
  ['GET', /^\/api\/tasks$/],
  ['PATCH', /^\/api\/tasks\/\d+$/], // marcar tarefa feita
  ['GET', /^\/api\/events$/],
  ['GET', /^\/api\/habits$/],
  ['GET', /^\/api\/workout$/],
  ['GET', /^\/api\/workout\/logs$/],
  ['POST', /^\/api\/workout\/logs$/], // registrar o treino do dia
  ['GET', /^\/api\/notes$/],
  ['GET', /^\/api\/financeiro\/resumo$/],
  ['GET', /^\/api\/local$/],
  ['GET', /^\/api\/feriados$/],
  ['DELETE', /^\/api\/relogio\/sessao$/], // o próprio relógio se desconecta
];

export function relogioPode(metodo: string, caminho: string): boolean {
  const limpo = caminho.replace(/\/+$/, '');
  const m = metodo.toUpperCase();
  return PERMITIDO.some(([metodoOk, re]) => metodoOk === m && re.test(limpo));
}

/** O código que o celular mostra: 6 dígitos, com zero à esquerda. */
export function novoCodigo(aleatorio: () => number): string {
  return String(Math.floor(aleatorio() * 1_000_000)).padStart(6, '0');
}

export const CODIGO_MINUTOS = 5;
export const SESSAO_DO_RELOGIO_DIAS = 180;

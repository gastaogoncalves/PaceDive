// Todo valor que o app pode gravar tem que caber na coluna que o recebe.
//
// Existe por causa de um 500 real: "mensal_ultimo_util" (18 caracteres) entrou
// na lista de repetições e a coluna `repeat` continuava com 16. O código
// validava o valor contra a lista, a lista estava certa, e o banco recusava —
// num ponto que nenhum teste de lógica alcança, porque o erro só existe na
// fronteira entre o código e o esquema.
//
// Aqui a fronteira é conferida direto: cada lista de valores contra a largura
// declarada no esquema.

import { getTableColumns } from 'drizzle-orm';
import { events, expenses, vales, workoutLogs } from '@/db/schema';
import { BENEFICIOS, TIPOS_DE_VALE } from '@/lib/vale';
import { EVENT_REPEATS, EXPENSE_TYPES } from '@/lib/http';

let falhas = 0;

function largura(coluna: unknown): number | undefined {
  // o drizzle guarda o tamanho do varchar em `length`
  return (coluna as { length?: number }).length;
}

function cabe(nome: string, valores: readonly string[], coluna: unknown) {
  const max = largura(coluna);
  if (max === undefined) {
    console.log(`?    ${nome}: coluna sem largura declarada (text) — cabe tudo`);
    return;
  }
  for (const v of valores) {
    const ok = v.length <= max;
    if (!ok) falhas++;
    console.log(`${ok ? 'OK  ' : 'ERRO'} ${nome}: "${v}" (${v.length}) em varchar(${max})`);
  }
}

cabe('events.repeat', EVENT_REPEATS, getTableColumns(events).repeat);
cabe('expenses.type', EXPENSE_TYPES, getTableColumns(expenses).type);
cabe('vales.beneficio', BENEFICIOS, getTableColumns(vales).beneficio);
cabe('vales.tipo', TIPOS_DE_VALE, getTableColumns(vales).tipo);

// Cor: "#RRGGBB" é o único formato que a rota aceita.
{
  const max = largura(getTableColumns(events).color) ?? 0;
  const ok = '#RRGGBB'.length <= max;
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} events.color: "#RRGGBB" (7) em varchar(${max})`);
}

// Texto livre com corte explícito na rota: o corte tem que ser <= a coluna.
{
  const casos: [string, number, unknown][] = [
    ['events.type (corte 32)', 32, getTableColumns(events).type],
    ['workout_logs.day (corte 16)', 16, getTableColumns(workoutLogs).day],
  ];
  for (const [nome, corte, coluna] of casos) {
    const max = largura(coluna) ?? Infinity;
    const ok = corte <= max;
    if (!ok) falhas++;
    console.log(`${ok ? 'OK  ' : 'ERRO'} ${nome} cabe em varchar(${max})`);
  }
}

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

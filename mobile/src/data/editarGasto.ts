import type { CampoEdicao } from '../components/EditarValor';
import { paraNumero } from '../lib/numero';
import { extrairDataPassada } from '../lib/comandoVoz';
import { updateExpense } from './api';
import type { Expense, ExpenseType } from './types';

// A edição de um gasto, igual no Financeiro e no Gráfico: descrição, valor,
// fixo/variável e a data. Morava só no Financeiro, e só com descrição e valor
// — gasto lançado no dia errado não tinha conserto sem apagar e refazer.

const paraTela = (iso: string) => iso.split('-').reverse().join('/');

export function camposDoGasto(e: Expense): CampoEdicao[] {
  return [
    { chave: 'desc', rotulo: 'Descrição', valor: e.desc },
    { chave: 'amount', rotulo: 'Valor (R$)', valor: String(e.amount).replace('.', ','), tipo: 'dinheiro' },
    {
      chave: 'type',
      rotulo: 'Tipo',
      valor: e.type,
      opcoes: [
        { valor: 'variavel', rotulo: 'Variável' },
        { valor: 'fixo', rotulo: 'Fixo' },
      ],
    },
    // Gasto que repete todo mês aparece projetado nos meses seguintes, com a
    // data de cada mês: mudar "a data" dele ali seria ambíguo. Fica de fora.
    ...(e.recurring ? [] : [{ chave: 'date', rotulo: 'Data', valor: paraTela(e.date), tipo: 'data' as const, placeholder: '25/09/2026' }]),
  ];
}

export async function salvarGasto(e: Expense, v: Record<string, string>): Promise<void> {
  let date: string | undefined;
  if (!e.recurring) {
    const t = v.date.trim();
    const lida = extrairDataPassada(/^\d{1,2}$/.test(t) ? `dia ${t}` : t).date;
    if (!lida) throw new Error('não entendi a data — escreva como 25/09/2026');
    if (lida !== e.date) date = lida;
  }
  await updateExpense(e.id, {
    desc: v.desc.trim(),
    amount: paraNumero(v.amount),
    type: v.type as ExpenseType,
    ...(date ? { date } : {}),
  });
}

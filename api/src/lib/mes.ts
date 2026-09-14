import { NextRequest } from 'next/server';
import { BadRequest } from './http';

// Antes a tela somava a tabela inteira: em janeiro o total ainda incluía
// setembro. Todo corte financeiro passa por aqui agora.

/** 'AAAA-MM' da query, ou o mês corrente. */
export function mesDaQuery(req: NextRequest): string {
  const mes = new URL(req.url).searchParams.get('mes');
  if (!mes) {
    const hoje = new Date();
    return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
  }
  if (!/^\d{4}-\d{2}$/.test(mes)) throw new BadRequest('mes precisa estar no formato AAAA-MM');
  return mes;
}

/** 'AAAA-MM' -> primeiro e último dia, como 'AAAA-MM-DD'. */
export function faixaDoMes(mes: string): { inicio: string; fim: string } {
  const [ano, m] = mes.split('-').map(Number);
  const ultimoDia = new Date(ano, m, 0).getDate(); // dia 0 do mês seguinte
  return { inicio: `${mes}-01`, fim: `${mes}-${String(ultimoDia).padStart(2, '0')}` };
}

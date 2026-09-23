import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { expenses } from '@/db/schema';
import { amount, BadRequest, isoDate, oneOf, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { gerarParcelas, type PeriodoParcela } from '@/lib/parcelas';
import { classificar } from '@/lib/classificador';

const PERIODOS = ['mensal', 'quinzenal', 'semanal'] as const;

/**
 * POST /api/expenses/parcelado
 * body: { desc, valor, parcelas, atual?, periodo?, primeiraData? }
 *
 * Cria um gasto por vencimento, de uma vez só. Em vez de o app disparar N
 * requisições e torcer pra todas darem certo — deixando meia compra no banco
 * se a quarta falhar —, tudo entra numa inserção só.
 *
 * `valor` é o de CADA parcela, não o total. É assim que a pessoa fala
 * ("quatro de 155,69") e assim que vem no cupom e na fatura.
 */
export const POST = route(async (req) => {
  const profileId = await currentProfileId(req);
  const body = await readJson(req);

  const desc = str(body, 'desc')!;
  const valor = amount(body, 'valor')!;

  const total = Number(body.parcelas);
  if (!Number.isInteger(total) || total < 2 || total > 60) {
    throw new BadRequest('parcelas precisa ser um inteiro entre 2 e 60');
  }

  const atual = body.atual === undefined ? 1 : Number(body.atual);
  if (!Number.isInteger(atual) || atual < 1 || atual > total) {
    throw new BadRequest(`atual precisa estar entre 1 e ${total}`);
  }

  const periodo = (oneOf(body, 'periodo', PERIODOS, false) ?? 'mensal') as PeriodoParcela;
  const primeiraData = isoDate(body, 'primeiraData', false) ?? new Date().toISOString().slice(0, 10);

  const geradas = gerarParcelas(desc, total, atual, periodo, primeiraData);

  const criadas = await getDb()
    .insert(expenses)
    .values(
      geradas.map((p) => ({
        profileId,
        desc: p.desc,
        amount: valor.toFixed(2),
        type: 'variavel' as const,
        category: str(body, 'category', false) ?? classificar(desc).categoria ?? null,
        date: p.date,
        // Recorrente NÃO: parcelamento tem fim, e recorrente se projeta pra
        // sempre. Marcar como recorrente faria o capacete aparecer no seu
        // orçamento daqui a dez anos.
        recurring: false,
      })),
    )
    .returning();

  return NextResponse.json(
    { parcelas: criadas, total: valor * criadas.length },
    { status: 201 },
  );
});

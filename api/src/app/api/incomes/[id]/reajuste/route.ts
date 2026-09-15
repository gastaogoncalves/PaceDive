import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { incomes } from '@/db/schema';
import { amount, BadRequest, numericId, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

type Ctx = { params: Promise<{ id: string }> };

/**
 * POST /api/incomes/:id/reajuste — body: { amount, desde: 'AAAA-MM' }
 *
 * Muda uma entrada recorrente A PARTIR de um mês, sem tocar no passado.
 *
 * Um PATCH no valor reescreveria a história: a linha é projetada em todo mês a
 * partir da data dela, então trocar 3800 por 4500 faria parecer que você
 * sempre ganhou 4500 — e o gráfico de evolução passaria a mentir sobre meses
 * que já fecharam.
 *
 * Aqui a linha antiga é ENCERRADA no mês anterior e uma nova começa. Cada mês
 * passa a guardar o que de fato entrou nele. Demissão é o mesmo movimento com
 * valor zero: encerra e não cria nada (mande `amount: 0`).
 */
export const POST = route<Ctx>(async (req, { params }) => {
  const profileId = await currentProfileId(req);
  const id = numericId((await params).id);
  const body = await readJson(req);

  const desde = str(body, 'desde')!;
  if (!/^\d{4}-\d{2}$/.test(desde)) throw new BadRequest('desde deve ser AAAA-MM');

  const novoValor = amount(body, 'amount')!;
  const db = getDb();

  const [atual] = await db
    .select()
    .from(incomes)
    .where(and(eq(incomes.id, id), eq(incomes.profileId, profileId)));

  if (!atual) return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (!atual.recurring) throw new BadRequest('só entrada recorrente tem reajuste');

  const [ano, mes] = desde.split('-').map(Number);
  const inicio = `${desde}-01`;

  // Último dia do mês anterior: `new Date(ano, mes - 1, 0)` — dia 0 volta pro
  // fim do mês de trás, e o mês do JS é zero-based, então `mes - 1` é o mês
  // pedido e o dia 0 dele é o fim do anterior.
  const anterior = new Date(ano, mes - 1, 0);
  const fimDoAnterior = `${anterior.getFullYear()}-${String(anterior.getMonth() + 1).padStart(2, '0')}-${String(anterior.getDate()).padStart(2, '0')}`;

  if (String(atual.date) > fimDoAnterior) {
    throw new BadRequest('essa entrada começa depois do mês pedido — edite o valor direto');
  }

  const [encerrada] = await db
    .update(incomes)
    .set({ until: fimDoAnterior })
    .where(and(eq(incomes.id, id), eq(incomes.profileId, profileId)))
    .returning();

  // Valor zero encerra e pronto: é o caso de perder a fonte de renda.
  if (novoValor <= 0) {
    return NextResponse.json({ encerrada, nova: null });
  }

  const [nova] = await db
    .insert(incomes)
    .values({
      profileId,
      desc: atual.desc,
      amount: novoValor.toFixed(2),
      date: inicio,
      recurring: true,
    })
    .returning();

  return NextResponse.json({ encerrada, nova }, { status: 201 });
});

import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { investments } from '@/db/schema';
import { amount, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { calcularRendimento, percentualDoCdi, serieCdi } from '@/lib/cdi';

// GET /api/investments — posições do perfil, maior primeiro, já com o quanto
// cada uma rendeu desde a data de aplicação.
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const rows = await getDb()
    .select()
    .from(investments)
    .where(eq(investments.profileId, profileId))
    .orderBy(desc(investments.amount));

  // O CDI vem do Banco Central, e a série começa na aplicação mais antiga:
  // uma busca só serve todas as posições.
  const maisAntiga = rows
    .map((r) => String(r.appliedAt))
    .sort()[0];

  let serie;
  try {
    serie = maisAntiga ? await serieCdi(maisAntiga) : [];
  } catch {
    // Banco Central fora do ar não pode derrubar a tela de investimentos: ela
    // mostra os saldos, e o rendimento aparece como indisponível.
    return NextResponse.json(rows.map((r) => ({ ...r, rendimento: null })));
  }

  return NextResponse.json(
    rows.map((r) => {
      const percentual = percentualDoCdi(r.rate);
      if (percentual === null) return { ...r, rendimento: null };
      return {
        ...r,
        rendimento: calcularRendimento(Number(r.amount), percentual, String(r.appliedAt), serie),
      };
    }),
  );
});

// POST /api/investments — body: { institution, product, rate?, amount }
export const POST = route(async (req) => {
  const profileId = await currentProfileId(req);
  const body = await readJson(req);

  const values = {
    profileId,
    institution: str(body, 'institution')!,
    product: str(body, 'product')!,
    rate: str(body, 'rate', false) ?? null,
    amount: amount(body, 'amount')!.toFixed(2),
    ...(typeof body.appliedAt === 'string' ? { appliedAt: body.appliedAt } : {}),
  };

  const [created] = await getDb().insert(investments).values(values).returning();
  return NextResponse.json(created, { status: 201 });
});

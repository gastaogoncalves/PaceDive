import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { locations } from '@/db/schema';
import { BadRequest, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { feriadosDoLocal } from '@/lib/feriados';
import { DADOS_DE_FERIADOS } from '@/lib/feriadosDados';

const DATA = /^\d{4}-\d{2}-\d{2}$/;

// GET /api/feriados?de=AAAA-MM-DD&ate=AAAA-MM-DD — os feriados do local do
// perfil no intervalo (sem local, só os nacionais). Até 5 anos por pedido (a agenda abre até 3 à frente).
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const p = new URL(req.url).searchParams;
  const de = p.get('de') ?? '';
  const ate = p.get('ate') ?? '';
  if (!DATA.test(de) || !DATA.test(ate) || de > ate) throw new BadRequest('intervalo inválido');
  if (Number(ate.slice(0, 4)) - Number(de.slice(0, 4)) > 4) throw new BadRequest('intervalo longo demais');

  const [local] = await getDb()
    .select({ uf: locations.uf, ibge: locations.ibge })
    .from(locations)
    .where(eq(locations.profileId, profileId));
  return NextResponse.json(feriadosDoLocal(DADOS_DE_FERIADOS, local ?? null, de, ate));
});

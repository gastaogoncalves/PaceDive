import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { locations } from '@/db/schema';
import { BadRequest, bool, readJson, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { acharCidade } from '@/lib/feriados';
import { DADOS_DE_FERIADOS } from '@/lib/feriadosDados';

const CAMPOS = { uf: locations.uf, ibge: locations.ibge, holidays: locations.holidays };

function resposta(row: { uf: string; ibge: number; holidays: boolean } | undefined) {
  if (!row) return NextResponse.json(null);
  const cidade = acharCidade(DADOS_DE_FERIADOS, row.ibge);
  return NextResponse.json({ uf: row.uf, ibge: row.ibge, cidade: cidade?.nome ?? '', feriados: row.holidays });
}

// GET /api/local — onde o perfil está, ou null se ainda não disse
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const [row] = await getDb().select(CAMPOS).from(locations).where(eq(locations.profileId, profileId));
  return resposta(row);
});

// PUT /api/local — body: { ibge?: number, feriados?: boolean }
//
// A UF não vem do app: sai do código IBGE, pra cidade e estado nunca
// discordarem. Código que não está na base é recusado.
export const PUT = route(async (req) => {
  const profileId = await currentProfileId(req);
  const body = await readJson(req);
  const feriados = bool(body, 'feriados');

  let cidade = null;
  if (body.ibge !== undefined) {
    if (typeof body.ibge !== 'number' || !Number.isInteger(body.ibge)) throw new BadRequest('cidade inválida');
    cidade = acharCidade(DADOS_DE_FERIADOS, body.ibge);
    if (!cidade) throw new BadRequest('cidade não encontrada');
  }
  if (!cidade && feriados === undefined) throw new BadRequest('nenhum campo pra atualizar');

  const db = getDb();
  if (!cidade) {
    const [row] = await db
      .update(locations)
      .set({ holidays: feriados!, updatedAt: new Date() })
      .where(eq(locations.profileId, profileId))
      .returning(CAMPOS);
    if (!row) throw new BadRequest('escolha a cidade primeiro');
    return resposta(row);
  }

  const valores = { uf: cidade.uf, ibge: cidade.ibge, updatedAt: new Date(), ...(feriados !== undefined ? { holidays: feriados } : {}) };
  const [row] = await db
    .insert(locations)
    .values({ profileId, ...valores })
    .onConflictDoUpdate({ target: locations.profileId, set: valores })
    .returning(CAMPOS);
  return resposta(row);
});

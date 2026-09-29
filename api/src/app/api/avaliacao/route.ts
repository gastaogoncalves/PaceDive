import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { appRatings } from '@/db/schema';
import { BadRequest, readJson, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

// GET /api/avaliacao — a sua nota do app (ou null).
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const [nota] = await getDb().select().from(appRatings).where(eq(appRatings.profileId, profileId));
  return NextResponse.json(nota ? { estrelas: nota.stars, comentario: nota.comment ?? '' } : null);
});

// PUT /api/avaliacao — body: { estrelas: 1..5, comentario? }
export const PUT = route(async (req) => {
  const profileId = await currentProfileId(req);
  const body = await readJson(req);
  const estrelas = body.estrelas;
  if (typeof estrelas !== 'number' || !Number.isInteger(estrelas) || estrelas < 1 || estrelas > 5) {
    throw new BadRequest('estrelas precisa ser um número de 1 a 5');
  }
  const comentario = typeof body.comentario === 'string' ? body.comentario.trim().slice(0, 500) : '';
  const valores = { stars: estrelas, comment: comentario || null, updatedAt: new Date() };
  await getDb()
    .insert(appRatings)
    .values({ profileId, ...valores })
    .onConflictDoUpdate({ target: appRatings.profileId, set: valores });
  return NextResponse.json({ ok: true });
});

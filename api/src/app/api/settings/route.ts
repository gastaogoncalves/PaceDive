import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { settings } from '@/db/schema';
import { amount, BadRequest, oneOf, readJson, route, str } from '@/lib/http';

export const THEMES = ['escuro', 'claro', 'auto'] as const;

const ROW_ID = 1; // app de usuário único: a config vive numa linha só

const DEFAULTS = { id: ROW_ID, monthlyBudget: '0', displayName: 'Você' };

// GET /api/settings — cria a linha padrão na primeira chamada, pra o app nunca
// receber 404 num banco recém-criado que ainda não passou pelo seed.
export const GET = route(async () => {
  const db = getDb();
  const [row] = await db.select().from(settings).where(eq(settings.id, ROW_ID));
  if (row) return NextResponse.json(row);

  const [created] = await db.insert(settings).values(DEFAULTS).onConflictDoNothing().returning();
  return NextResponse.json(created ?? DEFAULTS);
});

// PATCH /api/settings — body: { monthlyBudget?: number, displayName?: string }
export const PATCH = route(async (req) => {
  const body = await readJson(req);

  const patch = {
    ...(body.monthlyBudget !== undefined
      ? { monthlyBudget: String(amount(body, 'monthlyBudget')!) }
      : {}),
    ...(body.displayName !== undefined ? { displayName: str(body, 'displayName')! } : {}),
    ...(body.avatarUri !== undefined ? { avatarUri: str(body, 'avatarUri', false) ?? null } : {}),
    ...(body.accentColor !== undefined ? { accentColor: str(body, 'accentColor', false) ?? null } : {}),
    ...(body.theme !== undefined ? { theme: oneOf(body, 'theme', THEMES)! } : {}),
  };
  if (Object.keys(patch).length === 0) throw new BadRequest('nenhum campo pra atualizar');

  const db = getDb();
  const [updated] = await db
    .update(settings)
    .set(patch)
    .where(eq(settings.id, ROW_ID))
    .returning();

  if (updated) return NextResponse.json(updated);

  // linha ainda não existe — cria já com os valores enviados
  const [created] = await db
    .insert(settings)
    .values({ ...DEFAULTS, ...patch })
    .returning();
  return NextResponse.json(created);
});

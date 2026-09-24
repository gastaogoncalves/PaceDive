import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { settings } from '@/db/schema';
import { amount, BadRequest, oneOf, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

export const THEMES = ['escuro', 'claro', 'auto'] as const;

// Uma linha POR PERFIL, e o id da linha É o id do perfil.
//
// Antes era , uma configuração só pro app inteiro: tema, foto,
// cor do nome e orçamento eram compartilhados entre todos os perfis. Como a
// coluna já era um inteiro, ela vira a chave do perfil sem migração — a linha
// 1 que existe continua sendo a do perfil 1.
const DEFAULTS = { monthlyBudget: '0', displayName: 'Você' };

// As colunas que saem daqui — e `avatarData` NÃO está entre elas.
//
// Um `select()` solto traz tudo, e agora "tudo" inclui a foto em base64. Como
// as settings são lidas em toda tela, isso poria dezenas de KB em cada leitura
// sem que ninguém percebesse; a foto tem rota própria e é buscada uma vez.
const CAMPOS = {
  id: settings.id,
  monthlyBudget: settings.monthlyBudget,
  displayName: settings.displayName,
  avatarUri: settings.avatarUri,
  accentColor: settings.accentColor,
  theme: settings.theme,
};

// GET /api/settings — cria a linha padrão na primeira chamada, pra o app nunca
// receber 404 num banco recém-criado que ainda não passou pelo seed.
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const db = getDb();
  const [row] = await db.select(CAMPOS).from(settings).where(eq(settings.id, profileId));
  if (row) return NextResponse.json(row);

  const [created] = await db
    .insert(settings)
    .values({ ...DEFAULTS, id: profileId })
    .onConflictDoNothing()
    .returning(CAMPOS);
  return NextResponse.json(created ?? { ...DEFAULTS, id: profileId });
});

// PATCH /api/settings — body: { monthlyBudget?: number, displayName?: string }
export const PATCH = route(async (req) => {
  const profileId = await currentProfileId(req);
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
    .where(eq(settings.id, profileId))
    .returning(CAMPOS);

  if (updated) return NextResponse.json(updated);

  // linha ainda não existe — cria já com os valores enviados
  const [created] = await db
    .insert(settings)
    .values({ ...DEFAULTS, id: profileId, ...patch })
    .returning(CAMPOS);
  return NextResponse.json(created);
});

import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { profiles, profileSessions } from '@/db/schema';
import { BadRequest, readJson, route, str } from '@/lib/http';
import { hashToken, newSessionToken, randomPassword } from '@/lib/password';
import { expiraEm } from '@/lib/profile';

/**
 * POST /api/auth/google — body: { idToken } -> { token, profile }
 *
 * O celular faz o login com o Google e manda o id_token pra cá; quem valida é
 * o servidor.
 *
 * Validar é obrigatório e não é detalhe: o id_token é um JWT assinado pelo
 * Google, e sem conferir a assinatura qualquer um poderia forjar um dizendo
 * ser você. A conferência é feita contra o endpoint oficial do Google, que
 * checa assinatura e validade de uma vez.
 *
 * Também confiro a `aud`: um token legítimo, emitido para OUTRO aplicativo,
 * é assinado pelo Google do mesmo jeito. Sem essa checagem, um app qualquer
 * que o usuário tenha autorizado viraria chave de entrada aqui.
 */
export const POST = route(async (req) => {
  const clientIds = (process.env.GOOGLE_CLIENT_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (clientIds.length === 0) {
    return NextResponse.json(
      { error: 'login com Google não configurado (falta GOOGLE_CLIENT_IDS)' },
      { status: 503 },
    );
  }

  const body = await readJson(req);
  const idToken = str(body, 'idToken')!;

  const r = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
  );
  if (!r.ok) throw new BadRequest('token do Google inválido');

  const info = (await r.json()) as {
    sub?: string;
    aud?: string;
    email?: string;
    email_verified?: string | boolean;
    name?: string;
    exp?: string;
  };

  if (!info.sub) throw new BadRequest('token do Google sem identificação');
  if (!info.aud || !clientIds.includes(info.aud)) {
    throw new BadRequest('esse token foi emitido para outro aplicativo');
  }
  if (info.email_verified !== true && info.email_verified !== 'true') {
    throw new BadRequest('e-mail do Google não verificado');
  }
  if (info.exp && Number(info.exp) * 1000 < Date.now()) {
    throw new BadRequest('token do Google expirado');
  }

  const db = getDb();

  // Casa pelo `sub`, que é o id imutável da conta. E-mail o Google permite
  // trocar, então casar por ele deixaria você de fora do próprio perfil.
  let [perfil] = await db.select().from(profiles).where(eq(profiles.googleSub, info.sub));

  // Primeira entrada pelo Google: se já existe um perfil com esse nome, ele
  // é ADOTADO em vez de duplicado — é o caso de quem já usava senha e agora
  // quer entrar pelo Google, e não quer começar do zero.
  if (!perfil) {
    const nome = (info.name?.split(' ')[0] ?? info.email?.split('@')[0] ?? 'Você').slice(0, 48);
    const [existente] = await db.select().from(profiles).where(eq(profiles.name, nome));

    if (existente && !existente.googleSub) {
      [perfil] = await db
        .update(profiles)
        .set({ googleSub: info.sub, email: info.email ?? null })
        .where(eq(profiles.id, existente.id))
        .returning();
    } else {
      [perfil] = await db
        .insert(profiles)
        .values({
          name: existente ? `${nome} ${info.sub.slice(-4)}` : nome,
          // Senha aleatória que ninguém conhece: a coluna segue obrigatória e
          // a rota de senha não precisa de caso especial. Quem entra pelo
          // Google entra pelo Google.
          passwordHash: await randomPassword(),
          googleSub: info.sub,
          email: info.email ?? null,
        })
        .returning();
    }
  }

  const token = newSessionToken();
  await db.insert(profileSessions).values({
    tokenHash: await hashToken(token),
    profileId: perfil.id,
    expiresAt: expiraEm(),
  });

  return NextResponse.json({ token, profile: { id: perfil.id, name: perfil.name } });
});

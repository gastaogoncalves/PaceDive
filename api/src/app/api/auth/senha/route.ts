import { NextResponse } from 'next/server';
import { and, eq, ne } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { profiles, profileSessions, watchSessions } from '@/db/schema';
import { BadRequest, readJson, route, str, Unauthorized } from '@/lib/http';
import { hashPassword, hashToken, validarSenha, verifyPassword } from '@/lib/password';
import { currentProfileId } from '@/lib/profile';

/**
 * POST /api/auth/senha — body: { atual, nova }
 *
 * Trocar a senha não existia: quem desconfiasse que a senha vazou não tinha o
 * que fazer além de criar outro perfil e perder os dados.
 *
 * Pede a senha ATUAL mesmo já havendo sessão válida. A sessão fica guardada no
 * aparelho e volta sozinha — então quem pega o celular destravado tem sessão,
 * mas não tem a senha. Sem essa confirmação, essa pessoa trocaria a senha e
 * tomaria a conta.
 */
export const POST = route(async (req) => {
  const profileId = await currentProfileId(req);
  const body = await readJson(req);
  const atual = str(body, 'atual')!;
  const nova = str(body, 'nova')!;

  const db = getDb();
  const [perfil] = await db.select().from(profiles).where(eq(profiles.id, profileId));
  if (!perfil) throw new Unauthorized('perfil não encontrado');

  if (!(await verifyPassword(atual, perfil.passwordHash))) {
    throw new Unauthorized('a senha atual não confere');
  }

  const problema = validarSenha(nova, perfil.name);
  if (problema) throw new BadRequest(problema);

  if (await verifyPassword(nova, perfil.passwordHash)) {
    throw new BadRequest('a senha nova é igual à atual');
  }

  await db.update(profiles).set({ passwordHash: await hashPassword(nova) }).where(eq(profiles.id, profileId));

  // Derruba as sessões dos OUTROS aparelhos, mantendo este.
  //
  // É o que dá sentido à troca: se você está mudando a senha porque desconfia
  // que alguém entrou, deixar a sessão dessa pessoa viva não resolveria nada —
  // ela continuaria dentro sem nunca precisar da senha nova.
  const tokenAtual = req.headers.get('x-profile-token');
  const hashAtual = tokenAtual ? await hashToken(tokenAtual) : '';
  await db
    .delete(profileSessions)
    .where(and(eq(profileSessions.profileId, profileId), ne(profileSessions.tokenHash, hashAtual)));
  // Relógios também saem: senha trocada é sinal de que algo pode ter vazado.
  // (Sem a tabela ainda criada no banco, segue sem erro.)
  await db
    .delete(watchSessions)
    .where(eq(watchSessions.profileId, profileId))
    .catch(() => {});

  return NextResponse.json({ ok: true });
});

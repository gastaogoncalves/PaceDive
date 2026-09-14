import { NextRequest } from 'next/server';
import { and, eq, gt } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { profileSessions } from '@/db/schema';
import { hashToken } from './password';
import { BadRequest } from './http';

// O perfil vem do header `x-profile-token`, emitido por POST /api/auth/login.
// Vale lembrar o que isso é e o que não é: a API inteira já está atrás da
// `x-api-key`, que viaja dentro do APK — então a senha de perfil separa QUEM
// está usando o app, não protege a API de quem extraiu a chave do APK.

const PROFILE_PADRAO = 1;

/** Resolve o perfil do request. Sem token, cai no perfil 1 (dados antigos). */
export async function currentProfileId(req: NextRequest): Promise<number> {
  const token = req.headers.get('x-profile-token');
  if (!token) return PROFILE_PADRAO;

  const [sessao] = await getDb()
    .select()
    .from(profileSessions)
    .where(
      and(eq(profileSessions.tokenHash, await hashToken(token)), gt(profileSessions.expiresAt, new Date())),
    );

  if (!sessao) throw new BadRequest('sessão expirada — faça login de novo');
  return sessao.profileId;
}

export const SESSAO_DIAS = 90;

export function expiraEm(dias = SESSAO_DIAS): Date {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return d;
}

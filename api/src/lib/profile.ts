import { NextRequest } from 'next/server';
import { and, eq, gt } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { profileSessions, watchSessions } from '@/db/schema';
import { hashToken } from './password';
import { Proibido, Unauthorized } from './http';
import { relogioPode } from './relogio';

/** Token de sessão do relógio começa assim — o resto é igual ao do celular. */
export const PREFIXO_RELOGIO = 'rel_';

// Quem é o dono desta requisição.
//
// O perfil vem do header `x-profile-token`, emitido no login. Antes, request
// sem token caía no perfil 1 — e como a `x-api-key` viaja dentro do APK,
// qualquer um que extraísse a chave lia e escrevia os dados do perfil 1 sem
// nunca fazer login. O padrão existia de quando o app tinha um usuário só, e
// era a brecha mais séria que restava.
//
// Agora falha fechado: sem sessão válida, a rota não responde dado nenhum. A
// `x-api-key` continua na frente como primeira barreira, mas ela identifica o
// APLICATIVO, não a pessoa — só o token de sessão diz quem é você.

export async function currentProfileId(req: NextRequest): Promise<number> {
  const token = req.headers.get('x-profile-token');
  if (!token) throw new Unauthorized('faça login para continuar');

  // Sessão do relógio: tabela própria e só o que está em `relogio.ts`.
  //
  // O prefixo decide a tabela ANTES de consultar: assim um token de celular
  // vencido nunca toca a tabela do relógio (que pode nem existir ainda no
  // banco) e segue dando o 401 de sempre.
  if (token.startsWith(PREFIXO_RELOGIO)) {
    const [doRelogio] = await getDb()
      .select()
      .from(watchSessions)
      .where(
        and(eq(watchSessions.tokenHash, await hashToken(token)), gt(watchSessions.expiresAt, new Date())),
      );
    if (!doRelogio) throw new Unauthorized('relógio desconectado — pareie de novo pelo celular');
    if (!relogioPode(req.method, new URL(req.url).pathname)) {
      throw new Proibido('isso não dá pra fazer pelo relógio');
    }
    return doRelogio.profileId;
  }

  const [sessao] = await getDb()
    .select()
    .from(profileSessions)
    .where(
      and(
        eq(profileSessions.tokenHash, await hashToken(token)),
        gt(profileSessions.expiresAt, new Date()),
      ),
    );

  // Mesma resposta pra token inexistente e expirado: o app reage igual nos dois
  // casos (mandar você entrar de novo), e distinguir só ajudaria quem está
  // testando tokens.
  if (!sessao) throw new Unauthorized('sessão expirada — entre de novo');

  return sessao.profileId;
}

export const SESSAO_DIAS = 90;

export function expiraEm(dias = SESSAO_DIAS): Date {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return d;
}

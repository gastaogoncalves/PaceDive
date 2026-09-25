import { NextResponse } from 'next/server';
import { eq, gt, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { profiles, profileSessions } from '@/db/schema';
import { BadRequest, readJson, route, str } from '@/lib/http';
import { hashToken, newSessionToken, randomPassword } from '@/lib/password';
import { expiraEm } from '@/lib/profile';
import { veioDoAplicativo } from '@/lib/auth';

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

  // Pelo SITE, conta Google nova vira perfil NOVO — nunca adota um existente.
  //
  // O site não carrega a chave do app, então este endereço fica aberto a
  // qualquer pessoa com uma conta Google. As regras de adoção logo abaixo
  // foram escritas pra um app que só o dono tem: a regra 1, em especial,
  // entregaria o perfil dele ao primeiro desconhecido que clicasse no botão,
  // se a conta dele ainda não estivesse ligada. Pelo navegador, então, quem
  // não tem perfil ganha um perfil vazio só seu — os dados de cada perfil já
  // são isolados (idor.test) — e a adoção fica restrita ao APK.
  //
  // Um teto de cadastros por dia segura o outro risco de um cadastro aberto:
  // alguém criando perfis em série no banco do dono.
  if (!perfil && !veioDoAplicativo(req)) {
    const umDiaAtras = new Date(Date.now() - 24 * 3600 * 1000);
    const [{ recentes }] = await db
      .select({ recentes: sql<number>`count(*)::int` })
      .from(profiles)
      .where(gt(profiles.createdAt, umDiaAtras));
    if (recentes >= CADASTROS_POR_DIA) {
      return NextResponse.json(
        { error: 'muitos cadastros novos hoje — tente de novo amanhã' },
        { status: 429 },
      );
    }

    const nome = primeiroNome(info);
    const [nomeOcupado] = await db.select({ id: profiles.id }).from(profiles).where(eq(profiles.name, nome));
    [perfil] = await db
      .insert(profiles)
      .values({
        name: nomeOcupado ? `${nome} ${info.sub.slice(-4)}` : nome,
        passwordHash: await randomPassword(),
        googleSub: info.sub,
        email: info.email ?? null,
      })
      .returning();
  }

  // Primeira entrada pelo Google: adota um perfil existente em vez de criar
  // outro. Quem já usava senha e passou a entrar pelo Google não quer começar
  // do zero — e foi exatamente isso que aconteceu na primeira tentativa: o
  // Google devolveu "Gastão", o perfil se chamava "Gat", não casou por nome, e
  // a pessoa entrou num perfil vazio com todos os dados dela do lado.
  if (!perfil) {
    const nome = primeiroNome(info);

    // Regra 1: existe UM ÚNICO perfil no banco e ele não tem dono do Google.
    // Num app de uma pessoa só, esse perfil é dela — e comparar nomes falha
    // sempre que o apelido no app difere do nome na conta Google.
    //
    // A condição de perfil único é o que segura a regra: no dia em que houver
    // dois perfis, um login novo NÃO adota nada, porque aí a pergunta "de quem
    // são esses dados?" deixa de ter resposta óbvia.
    const todos = await db.select().from(profiles);
    const unicoSemGoogle = todos.length === 1 && !todos[0].googleSub ? todos[0] : null;

    // Regra 2: o nome bate. Continua valendo pra quando houver vários perfis.
    const [porNome] = await db.select().from(profiles).where(eq(profiles.name, nome));
    const existente = unicoSemGoogle ?? porNome;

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

/** Cadastros novos pelo site em 24 h, somando todo mundo. */
const CADASTROS_POR_DIA = 3;

/** "Maria Clara Souza" -> "Maria"; sem nome, o começo do e-mail. */
function primeiroNome(info: { name?: string; email?: string }): string {
  return (info.name?.split(' ')[0] || info.email?.split('@')[0] || 'Você').slice(0, 43);
}

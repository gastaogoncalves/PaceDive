import { and, eq, inArray, or } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { friendCodes, friendShares, friendships, profiles } from '@/db/schema';
import { novoCodigoDeAmigo } from './amigos';
import { Proibido } from './http';

type Db = ReturnType<typeof getDb>;

// Consultas do hub de amigos que várias rotas usam.

/** As amizades (pendentes e aceitas) em que `eu` está, de qualquer lado. */
export async function amizadesDe(db: Db, eu: number) {
  return db
    .select()
    .from(friendships)
    .where(or(eq(friendships.fromId, eu), eq(friendships.toId, eu)));
}

/** Barra quem não é amigo ACEITO. É a porta de toda leitura entre perfis. */
export async function exigirAmizade(db: Db, eu: number, outro: number): Promise<void> {
  const [a] = await db
    .select({ id: friendships.id })
    .from(friendships)
    .where(
      and(
        eq(friendships.status, 'aceita'),
        or(
          and(eq(friendships.fromId, eu), eq(friendships.toId, outro)),
          and(eq(friendships.fromId, outro), eq(friendships.toId, eu)),
        ),
      ),
    );
  if (!a) throw new Proibido('vocês não são amigos no PaceDive');
}

/** O código do perfil, criado na primeira vez que for pedido. */
export async function codigoDe(db: Db, eu: number): Promise<string> {
  const [achado] = await db.select().from(friendCodes).where(eq(friendCodes.profileId, eu));
  if (achado) return achado.code;
  // Sorteia até não colidir (31^6 ≈ 887 milhões: colisão é raríssima).
  for (let i = 0; i < 5; i++) {
    const code = novoCodigoDeAmigo(() => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32);
    const [criado] = await db.insert(friendCodes).values({ profileId: eu, code }).onConflictDoNothing().returning();
    if (criado) return criado.code;
    const [corrida] = await db.select().from(friendCodes).where(eq(friendCodes.profileId, eu));
    if (corrida) return corrida.code;
  }
  throw new Error('não consegui gerar o código de amigo');
}

export interface Compartilho {
  treinos: boolean;
  conquistas: boolean;
  treinoCopiavel: boolean;
}

export const NADA: Compartilho = { treinos: false, conquistas: false, treinoCopiavel: false };

export async function compartilhoDe(db: Db, perfil: number): Promise<Compartilho> {
  const [c] = await db
    .select({ treinos: friendShares.treinos, conquistas: friendShares.conquistas, treinoCopiavel: friendShares.treinoCopiavel })
    .from(friendShares)
    .where(eq(friendShares.profileId, perfil));
  return c ?? NADA;
}

/** Nome de cada perfil (só o nome: nunca e-mail nem nada mais). */
export async function nomesDe(db: Db, ids: number[]): Promise<Map<number, string>> {
  if (ids.length === 0) return new Map();
  const rows = await db.select({ id: profiles.id, name: profiles.name }).from(profiles).where(inArray(profiles.id, ids));
  return new Map(rows.map((r) => [r.id, r.name]));
}

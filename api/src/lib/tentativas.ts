import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { loginAttempts } from '@/db/schema';

// Trava de força bruta no login.
//
// Sem isso, a senha de perfil é um cadeado que aceita tentativas infinitas:
// com 4 dígitos são 10 mil combinações, que um script vence em minutos.
//
// A espera cresce a cada rodada de erros em vez de bloquear de vez. Bloqueio
// permanente vira negação de serviço contra você mesmo — quem soubesse o seu
// nome de perfil conseguiria te trancar pra fora quando quisesse.

const LIVRES = 5; // erros antes da primeira espera
const ESPERAS_MIN = [1, 5, 15, 60]; // minutos, por rodada de erros

const normalizar = (nome: string) => nome.trim().toLowerCase().slice(0, 48);

export interface Trava {
  travado: boolean;
  /** Quanto falta, em segundos. */
  faltam: number;
}

export async function estaTravado(nome: string): Promise<Trava> {
  const [linha] = await getDb()
    .select()
    .from(loginAttempts)
    .where(eq(loginAttempts.name, normalizar(nome)));

  if (!linha?.lockedUntil) return { travado: false, faltam: 0 };

  const faltam = Math.ceil((linha.lockedUntil.getTime() - Date.now()) / 1000);
  return faltam > 0 ? { travado: true, faltam } : { travado: false, faltam: 0 };
}

export async function registrarErro(nome: string): Promise<void> {
  const chave = normalizar(nome);
  const db = getDb();

  const [atual] = await db.select().from(loginAttempts).where(eq(loginAttempts.name, chave));
  const falhas = (atual?.failures ?? 0) + 1;

  // Passou das tentativas livres: cada rodada seguinte espera mais.
  const rodada = Math.floor((falhas - LIVRES - 1) / LIVRES);
  const espera =
    falhas > LIVRES ? ESPERAS_MIN[Math.min(rodada, ESPERAS_MIN.length - 1)] : 0;

  const lockedUntil = espera > 0 ? new Date(Date.now() + espera * 60_000) : null;

  await db
    .insert(loginAttempts)
    .values({ name: chave, failures: falhas, lockedUntil, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: loginAttempts.name,
      set: { failures: falhas, lockedUntil, updatedAt: new Date() },
    });
}

/** Login certo zera o contador — erro de digitação não acumula pra sempre. */
export async function limparErros(nome: string): Promise<void> {
  await getDb().delete(loginAttempts).where(eq(loginAttempts.name, normalizar(nome)));
}

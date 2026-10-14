import { NextResponse } from 'next/server';
import { eq, inArray, or } from 'drizzle-orm';
import { getDb } from '@/db/client';
import * as t from '@/db/schema';
import { BadRequest, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

/**
 * DELETE /api/conta — body: { confirmar: 'EXCLUIR' } → { ok: true }
 *
 * Apaga o perfil de quem está logado e TUDO que é dele. A Play Store exige
 * que quem cria conta no app consiga apagá-la pelo próprio app.
 *
 * O texto de confirmação vai junto pra um toque por engano (ou um pedido
 * repetido) nunca apagar nada: só a tela de exclusão manda "EXCLUIR".
 * O relógio não chega aqui (rota fora da lista de `relogio.ts`).
 */
export const DELETE = route(async (req) => {
  const perfil = await currentProfileId(req);
  const body = await readJson(req);
  if (str(body, 'confirmar') !== 'EXCLUIR') throw new BadRequest('confirmação ausente');

  const db = getDb();

  // Tabela que ainda não existe no banco (SQL pendente no Neon) não tem nada
  // pra apagar — segue pras outras em vez de parar no meio.
  const apagar = async (feito: () => Promise<unknown>) => {
    try {
      await feito();
    } catch (e) {
      const codigo = (e as { code?: string; cause?: { code?: string } }).code ?? (e as { cause?: { code?: string } }).cause?.code;
      if (codigo !== '42P01') throw e;
    }
  };

  const desejos = await db.select({ id: t.wishes.id }).from(t.wishes).where(eq(t.wishes.profileId, perfil));
  if (desejos.length) {
    await apagar(() => db.delete(t.wishOptions).where(inArray(t.wishOptions.wishId, desejos.map((d) => d.id))));
  }

  const doPerfil = [
    t.tasks, t.habits, t.events, t.notes, t.expenses, t.incomes, t.investments, t.assets,
    t.workoutExercises, t.workoutLogs, t.shoppingItems, t.wishes, t.purchaseItems, t.purchases,
    t.timings, t.locations, t.places, t.watchCodes, t.watchSessions, t.friendCodes, t.friendShares,
    t.bankNotifications, t.appRatings, t.vales, t.marcados,
  ] as const;
  for (const tabela of doPerfil) {
    await apagar(() => db.delete(tabela).where(eq(tabela.profileId, perfil)));
  }

  await apagar(() =>
    db.delete(t.friendships).where(or(eq(t.friendships.fromId, perfil), eq(t.friendships.toId, perfil))),
  );
  await apagar(() =>
    db.delete(t.friendMessages).where(or(eq(t.friendMessages.fromId, perfil), eq(t.friendMessages.toId, perfil))),
  );
  // `settings` usa o próprio id como chave do perfil.
  await apagar(() => db.delete(t.settings).where(eq(t.settings.id, perfil)));

  // Por último a sessão e o perfil: se algo acima falhar, a pessoa continua
  // logada e pode tentar de novo.
  await db.delete(t.profileSessions).where(eq(t.profileSessions.profileId, perfil));
  await db.delete(t.profiles).where(eq(t.profiles.id, perfil));

  return NextResponse.json({ ok: true });
});

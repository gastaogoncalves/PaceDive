import { NextResponse } from 'next/server';
import { and, eq, max } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { friendMessages, friendships } from '@/db/schema';
import { route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

// GET /api/amigos/novidades — o que acende a bolinha: pedidos de amizade
// esperando você e, por amigo, o id da última mensagem que ELE mandou.
//
// "Lida" não fica no servidor: o app guarda até onde viu cada conversa e
// compara com isto. Leve de propósito — o app pergunta de minuto em minuto.
export const GET = route(async (req) => {
  const eu = await currentProfileId(req);
  const db = getDb();
  const [pedidos, mensagens] = await Promise.all([
    db
      .select({ id: friendships.id })
      .from(friendships)
      .where(and(eq(friendships.toId, eu), eq(friendships.status, 'pendente'))),
    db
      .select({ perfilId: friendMessages.fromId, ultimoId: max(friendMessages.id) })
      .from(friendMessages)
      .where(eq(friendMessages.toId, eu))
      .groupBy(friendMessages.fromId),
  ]);
  return NextResponse.json({
    pedidos: pedidos.length,
    mensagens: mensagens.map((m) => ({ perfilId: m.perfilId, ultimoId: m.ultimoId ?? 0 })),
  });
});

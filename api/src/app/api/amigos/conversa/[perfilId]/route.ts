import { NextResponse } from 'next/server';
import { and, asc, desc, eq, gt, or } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { friendMessages } from '@/db/schema';
import { BadRequest, numericId, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { exigirAmizade } from '@/lib/amigosDb';

type Ctx = { params: Promise<{ perfilId: string }> };

const MAX = 1000;

const entre = (a: number, b: number) =>
  or(
    and(eq(friendMessages.fromId, a), eq(friendMessages.toId, b)),
    and(eq(friendMessages.fromId, b), eq(friendMessages.toId, a)),
  );

// GET /api/amigos/conversa/:perfilId[?depois=id] — as mensagens com um amigo.
// Sem `depois`: as 100 últimas. Com ele: só as novas (o app pergunta de tempos
// em tempos enquanto a conversa está aberta).
export const GET = route<Ctx>(async (req, { params }) => {
  const eu = await currentProfileId(req);
  const outro = numericId((await params).perfilId);
  const db = getDb();
  await exigirAmizade(db, eu, outro);

  const depois = req.nextUrl.searchParams.get('depois');
  if (depois) {
    const rows = await db
      .select()
      .from(friendMessages)
      .where(and(entre(eu, outro), gt(friendMessages.id, numericId(depois))))
      .orderBy(asc(friendMessages.id));
    return NextResponse.json(rows);
  }
  const rows = await db.select().from(friendMessages).where(entre(eu, outro)).orderBy(desc(friendMessages.id)).limit(100);
  return NextResponse.json(rows.reverse());
});

// POST /api/amigos/conversa/:perfilId — body: { text }
export const POST = route<Ctx>(async (req, { params }) => {
  const eu = await currentProfileId(req);
  const outro = numericId((await params).perfilId);
  const text = str(await readJson(req), 'text')!.trim();
  if (!text) throw new BadRequest('mensagem vazia');
  if (text.length > MAX) throw new BadRequest(`mensagem com mais de ${MAX} caracteres`);
  const db = getDb();
  await exigirAmizade(db, eu, outro);
  const [criada] = await db.insert(friendMessages).values({ fromId: eu, toId: outro, text }).returning();
  return NextResponse.json(criada, { status: 201 });
});

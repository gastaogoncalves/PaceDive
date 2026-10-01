import { NextResponse } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { bankNotifications, expenses, incomes } from '@/db/schema';
import { BadRequest, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { hashToken } from '@/lib/password';
import { classificar } from '@/lib/classificador';
import { hojeNoBrasil } from '@/lib/amigos';
import { lerNotificacao } from '@/lib/notificacaoBanco';

// POST /api/banco/notificacoes — o celular repassa uma notificação do app do
// banco (Nubank), assim que ela aparece. Aqui ela é lida e, se for compra ou
// Pix, vira gasto/entrada na hora. O que não der pra ler fica guardado como
// `nao_lida` e aparece no Financeiro (GET abaixo).
//
// body: { chave, app, titulo, texto, quando (ms) }
// `chave` identifica a notificação no aparelho: repetida, não lança de novo.
export const POST = route(async (req) => {
  const profileId = await currentProfileId(req);
  const body = await readJson(req);
  const chave = str(body, 'chave')!.slice(0, 500);
  const app = str(body, 'app')!.slice(0, 64);
  const titulo = (typeof body.titulo === 'string' ? body.titulo : '').trim().slice(0, 200);
  const texto = (typeof body.texto === 'string' ? body.texto : '').trim().slice(0, 1000);
  if (!titulo && !texto) throw new BadRequest('notificação sem texto');
  const quando = typeof body.quando === 'number' && Number.isFinite(body.quando) ? new Date(body.quando) : new Date();

  const db = getDb();
  const [nova] = await db
    .insert(bankNotifications)
    .values({
      profileId,
      key: await hashToken(`${profileId}|${chave}`),
      app,
      title: titulo,
      text: texto,
      postedAt: quando,
      status: 'nao_lida',
    })
    .onConflictDoNothing()
    .returning();
  if (!nova) return NextResponse.json({ status: 'repetida' });

  const leitura = lerNotificacao(titulo, texto);
  if (!leitura) return NextResponse.json({ status: 'nao_lida', id: nova.id }, { status: 201 });
  if (leitura.tipo === 'ignorar') {
    await db.update(bankNotifications).set({ status: 'ignorada' }).where(eq(bankNotifications.id, nova.id));
    return NextResponse.json({ status: 'ignorada', motivo: leitura.motivo }, { status: 201 });
  }

  const date = hojeNoBrasil(quando);
  if (leitura.tipo === 'gasto') {
    const [gasto] = await db
      .insert(expenses)
      .values({
        profileId,
        desc: leitura.descricao,
        amount: leitura.valor.toFixed(2),
        type: 'variavel',
        category: classificar(leitura.descricao).categoria ?? null,
        date,
      })
      .returning();
    await db.update(bankNotifications).set({ status: 'lancada', expenseId: gasto.id }).where(eq(bankNotifications.id, nova.id));
    return NextResponse.json({ status: 'lancada', tipo: 'gasto', lancamento: gasto }, { status: 201 });
  }

  const [entrada] = await db
    .insert(incomes)
    .values({ profileId, desc: leitura.descricao, amount: leitura.valor.toFixed(2), date })
    .returning();
  await db.update(bankNotifications).set({ status: 'lancada', incomeId: entrada.id }).where(eq(bankNotifications.id, nova.id));
  return NextResponse.json({ status: 'lancada', tipo: 'entrada', lancamento: entrada }, { status: 201 });
});

// GET /api/banco/notificacoes — as que o app não soube ler (mais novas primeiro).
// Com ?todas=1: as 20 últimas que chegaram, de qualquer jeito, com o que
// aconteceu com cada uma (tela Nubank: "o app está lendo?").
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  if (new URL(req.url).searchParams.get('todas') === '1') {
    const todas = await getDb()
      .select({
        id: bankNotifications.id,
        app: bankNotifications.app,
        titulo: bankNotifications.title,
        texto: bankNotifications.text,
        quando: bankNotifications.postedAt,
        status: bankNotifications.status,
      })
      .from(bankNotifications)
      .where(eq(bankNotifications.profileId, profileId))
      .orderBy(desc(bankNotifications.createdAt))
      .limit(20);
    return NextResponse.json(todas);
  }
  const lista = await getDb()
    .select({
      id: bankNotifications.id,
      app: bankNotifications.app,
      titulo: bankNotifications.title,
      texto: bankNotifications.text,
      quando: bankNotifications.postedAt,
    })
    .from(bankNotifications)
    .where(and(eq(bankNotifications.profileId, profileId), eq(bankNotifications.status, 'nao_lida')))
    .orderBy(desc(bankNotifications.postedAt))
    .limit(50);
  return NextResponse.json(lista);
});

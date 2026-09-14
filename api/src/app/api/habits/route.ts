import { NextResponse } from 'next/server';
import { asc } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { habits } from '@/db/schema';
import { readJson, route, str, weekDays } from '@/lib/http';

// GET /api/habits
export const GET = route(async () => {
  const rows = await getDb().select().from(habits).orderBy(asc(habits.name));
  return NextResponse.json(rows);
});

// POST /api/habits — body: { name, days?: boolean[7] }
// O id da tabela é varchar (slug), então geramos a partir do nome.
export const POST = route(async (req) => {
  const body = await readJson(req);
  const name = str(body, 'name')!;
  const days = weekDays(body, 'days', false) ?? Array(7).fill(false);

  const [created] = await getDb().insert(habits).values({ id: slug(name), name, days }).returning();

  return NextResponse.json(created, { status: 201 });
});

function slug(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // tira os acentos separados pelo NFD
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 20);
  // sufixo curto evita colidir com um hábito de nome parecido
  return `${base || 'habito'}-${Date.now().toString(36).slice(-4)}`;
}

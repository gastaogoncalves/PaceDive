import { NextResponse } from 'next/server';
import { desc } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { tasks } from '@/db/schema';
import { isoDate, oneOf, readJson, route, str, TASK_CATEGORIES } from '@/lib/http';

// GET /api/tasks — lista todas as tarefas (mais recentes primeiro)
export const GET = route(async () => {
  const rows = await getDb().select().from(tasks).orderBy(desc(tasks.createdAt));
  return NextResponse.json(rows);
});

// POST /api/tasks — body: { title, category, dueDate?: 'AAAA-MM-DD' | null }
export const POST = route(async (req) => {
  const body = await readJson(req);
  // valida ANTES de tocar no banco, pra um corpo invalido virar 400 e nao um
  // erro de conexao mascarado
  const values = {
    title: str(body, 'title')!,
    category: oneOf(body, 'category', TASK_CATEGORIES)!,
    dueDate: (isoDate(body, 'dueDate', false) ?? null) as string | null,
  };

  const [created] = await getDb().insert(tasks).values(values).returning();

  return NextResponse.json(created, { status: 201 });
});

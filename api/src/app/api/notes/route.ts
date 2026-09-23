import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { notes } from '@/db/schema';
import { oneOf, readJson, route, str, TASK_CATEGORIES } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

// GET /api/notes — editadas mais recentemente primeiro
export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const rows = await getDb()
    .select()
    .from(notes)
    .where(eq(notes.profileId, profileId))
    .orderBy(desc(notes.updatedAt));
  return NextResponse.json(rows);
});

// POST /api/notes — body: { title, category, content? }
export const POST = route(async (req) => {
  const body = await readJson(req);
  const profileId = await currentProfileId(req);
  const values = {
    profileId,
    title: str(body, 'title')!,
    category: oneOf(body, 'category', TASK_CATEGORIES)!,
    content: typeof body.content === 'string' ? body.content : '',
  };

  const [created] = await getDb().insert(notes).values(values).returning();

  return NextResponse.json(created, { status: 201 });
});

import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { getDb } from '@/db/client';

// GET /api/health — sem API key, pra confirmar que o deploy está de pé.
// Reporta só se as variáveis EXISTEM (nunca o valor delas), porque esquecer
// de configurá-las no Vercel é o erro mais provável na hora de subir.
// Nunca prerenderizar: o health precisa refletir o estado real do runtime.
export const dynamic = 'force-dynamic';

export async function GET() {
  let database: 'ok' | 'sem DATABASE_URL' | 'erro ao conectar' = 'ok';

  if (!process.env.DATABASE_URL) {
    database = 'sem DATABASE_URL';
  } else {
    try {
      await getDb().execute(sql`select 1`);
    } catch {
      database = 'erro ao conectar';
    }
  }

  const apiKeyConfigurada = Boolean(process.env.API_KEY);
  const ok = database === 'ok' && apiKeyConfigurada;

  return NextResponse.json(
    {
      ok,
      service: 'pacedive-api',
      database,
      apiKeyConfigurada,
      ...(apiKeyConfigurada
        ? {}
        : { aviso: 'API_KEY não configurada — as rotas de dados respondem 503 até você definir.' }),
    },
    { status: ok ? 200 : 503 },
  );
}

import { drizzle, NeonHttpDatabase } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';
import * as schema from './schema';

// Conexão criada sob demanda (não no import) — assim `next build` não quebra
// por falta de DATABASE_URL; a variável só precisa existir em runtime (Vercel)
// ou quando você rodar a API localmente.
let _db: NeonHttpDatabase<typeof schema> | null = null;

export function getDb() {
  if (_db) return _db;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL não configurada — veja .env.example');
  }
  _db = drizzle(neon(url), { schema });
  return _db;
}

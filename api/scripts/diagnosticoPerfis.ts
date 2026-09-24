// Diagnóstico (só leitura): quais perfis existem e de quem são os dados de
// cada tabela. Serve pra conferir o banco depois de mexer em login/perfis.
//
// Rodar: npx tsx scripts/diagnosticoPerfis.ts   (precisa de DATABASE_URL)

import '../src/lib/env';
import { sql } from 'drizzle-orm';
import { getDb } from '../src/db/client';
async function main() {
  const db = getDb();
  const { rows } = await db.execute(sql`
    SELECT id, name, email, google_sub IS NOT NULL AS tem_google, created_at
    FROM profiles ORDER BY id
  `);
  console.log('perfis:');
  for (const p of rows) console.log(`  #${p.id} ${String(p.name).padEnd(14)} email=${p.email ?? '-'}  google=${p.tem_google}`);

  console.log('\nonde estao os dados:');
  for (const t of ['tasks','expenses','incomes','investments','assets','notes','events','habits','workout_exercises','purchases','shopping_items','wishes','workout_logs','settings']) {
    const col = t === 'settings' ? 'id' : 'profile_id';
    const { rows: r } = await db.execute(sql.raw(`SELECT ${col} AS perfil, count(*)::int AS n FROM ${t} GROUP BY ${col} ORDER BY ${col}`));
    if (r.length) console.log(`  ${t.padEnd(18)} ${r.map((x: Record<string, unknown>) => `perfil ${x.perfil}: ${x.n}`).join(' | ')}`);
  }
}
main();

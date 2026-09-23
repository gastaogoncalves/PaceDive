/**
 * Cria a coluna de categoria dos gastos e classifica o que já existe.
 *
 * Retroativo de propósito: sem isso o gráfico por categoria começaria vazio e
 * só ficaria útil daqui a meses. O classificador já existia — é o mesmo do
 * extrato do Nubank, com ~200 estabelecimentos e 33 casos de teste.
 *
 * Idempotente.
 *
 * Rodar: npx tsx scripts/migrarCategorias.ts
 */
import '../src/lib/env';
import { eq, isNull, sql } from 'drizzle-orm';
import { getDb } from '../src/db/client';
import { expenses } from '../src/db/schema';
import { classificar } from '../src/lib/classificador';

async function main() {
  const db = getDb();

  await db.execute(sql`ALTER TABLE expenses ADD COLUMN IF NOT EXISTS category varchar(24)`);

  const semCategoria = await db.select().from(expenses).where(isNull(expenses.category));
  console.log(`${semCategoria.length} gastos sem categoria`);

  const contagem: Record<string, number> = {};
  for (const g of semCategoria) {
    const { categoria } = classificar(g.desc);
    if (!categoria) continue;
    await db.update(expenses).set({ category: categoria }).where(eq(expenses.id, g.id));
    contagem[categoria] = (contagem[categoria] ?? 0) + 1;
  }

  console.log('classificados:');
  for (const [c, n] of Object.entries(contagem).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${c.padEnd(14)} ${n}`);
  }

  const { rows } = await db.execute(sql`
    SELECT coalesce(category,'(sem categoria)') AS cat, count(*)::int AS n, sum(amount)::float AS total
    FROM expenses WHERE profile_id = 1 GROUP BY 1 ORDER BY 3 DESC`);
  console.log('\nseu financeiro por categoria:');
  for (const r of rows) console.log(`  ${String(r.cat).padEnd(18)} ${r.n} lançamentos  R$ ${Number(r.total).toFixed(2)}`);
}
main();

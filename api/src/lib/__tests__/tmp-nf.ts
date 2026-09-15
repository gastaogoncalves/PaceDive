import '../env';
import { desc, eq } from 'drizzle-orm';
import { getDb } from '../../db/client';
import { purchaseItems, purchases } from '../../db/schema';
import { entenderProduto } from '../produto';

async function main() {
  const db = getDb();
  const notas = await db.select().from(purchases).orderBy(desc(purchases.id));
  for (const n of notas) console.log(`#${n.id} ${n.estabelecimento} | ${n.date} | R$${n.total} | chave ${n.chave}`);
  const ultima = notas[0];
  const itens = await db.select().from(purchaseItems).where(eq(purchaseItems.purchaseId, ultima.id));
  console.log(`\n--- ${itens.length} itens da nota #${ultima.id}, reagrupados com o codigo de agora ---`);
  for (const i of itens) {
    const p = entenderProduto(i.descricao);
    console.log(`${i.descricao.padEnd(24)} | ${String(p.cluster).padEnd(28)} | marca=${p.marca ?? '-'} | ${i.valorUnitario} | base=${i.precoBase ?? '-'}${p.unidadeBase ?? ''}`);
  }
}
main();

/**
 * Liga uma identidade Google ao perfil que tem os dados, e apaga o perfil
 * vazio que o primeiro login criou.
 *
 * O login com Google tentava adotar um perfil existente comparando o NOME, e o
 * Google devolveu "Gastão" enquanto o perfil se chamava "Gat". Sem casar, ele
 * criou um perfil novo — tecnicamente correto e, na prática, a pessoa entra e
 * não vê nada do que é seu.
 *
 * Também limpa linhas de `settings` de perfis que não existem mais: a rota de
 * configurações cria uma linha na primeira leitura, então cada perfil de teste
 * deixou a sua para trás.
 *
 * Rodar: npx tsx scripts/vincularGoogle.ts <idDoPerfilComDados> <idDoPerfilGoogle>
 */

import '../src/lib/env';
import { eq, sql } from 'drizzle-orm';
import { getDb } from '../src/db/client';
import { profiles, profileSessions, settings } from '../src/db/schema';

async function main() {
  const destino = Number(process.argv[2]);
  const origem = Number(process.argv[3]);

  if (!Number.isInteger(destino) || !Number.isInteger(origem)) {
    console.error('uso: npx tsx scripts/vincularGoogle.ts <perfilComDados> <perfilDoGoogle>');
    process.exit(1);
  }

  const db = getDb();
  const [comDados] = await db.select().from(profiles).where(eq(profiles.id, destino));
  const [doGoogle] = await db.select().from(profiles).where(eq(profiles.id, origem));

  if (!comDados || !doGoogle) {
    console.error('um dos perfis não existe');
    process.exit(1);
  }
  if (!doGoogle.googleSub) {
    console.error(`o perfil #${origem} não tem identidade Google — nada a mover`);
    process.exit(1);
  }

  console.log(`movendo a identidade de #${origem} (${doGoogle.email}) para #${destino} (${comDados.name})`);

  // O `sub` sai do perfil vazio ANTES de entrar no outro: a coluna é única, e
  // os dois não podem carregar o mesmo valor nem por um instante.
  await db.update(profiles).set({ googleSub: null, email: null }).where(eq(profiles.id, origem));
  await db
    .update(profiles)
    .set({ googleSub: doGoogle.googleSub, email: doGoogle.email })
    .where(eq(profiles.id, destino));

  await db.delete(profileSessions).where(eq(profileSessions.profileId, origem));
  await db.delete(settings).where(eq(settings.id, origem));
  await db.delete(profiles).where(eq(profiles.id, origem));
  console.log(`perfil #${origem} removido`);

  // Configurações órfãs: perfil apagado, linha de settings ficou.
  const { rowCount } = await db.execute(sql`
    DELETE FROM settings WHERE id NOT IN (SELECT id FROM profiles)
  `);
  console.log(`configurações órfãs removidas: ${rowCount ?? 0}`);

  const { rows } = await db.execute(sql`
    SELECT id, name, email, google_sub IS NOT NULL AS tem_google FROM profiles ORDER BY id
  `);
  console.log('\nperfis agora:');
  for (const p of rows) {
    console.log(`  #${p.id} ${String(p.name).padEnd(14)} email=${p.email ?? '-'}  google=${p.tem_google}`);
  }
}

main();

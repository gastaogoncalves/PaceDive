/**
 * Isola por perfil as tabelas que nasceram globais.
 *
 * O app começou com um usuário só, então tasks, habits, events, notes e o
 * treino não tinham dono. Quando os perfis com senha entraram, a senha passou a
 * separar QUEM entra — mas não O QUE cada um vê: dois perfis compartilhavam
 * tarefas, hábitos, agenda, notas e treino. A senha dava uma sensação de
 * privacidade que os dados não tinham.
 *
 * Escrito à mão, e não por `drizzle-kit push`, porque ele ofereceu TRUNCATE na
 * tabela de perfis na última alteração parecida — apagar dados pra criar uma
 * restrição não é uma opção aqui.
 *
 * Idempotente: pode rodar duas vezes sem estragar nada.
 *
 * Rodar: npx tsx scripts/migrarIsolamento.ts
 */

import '../src/lib/env';
import { sql } from 'drizzle-orm';
import { getDb } from '../src/db/client';

// Tudo que existe hoje é do perfil 1 — o único que existia quando esses dados
// foram criados. Por isso o DEFAULT 1 e o backfill para 1.
const DONO_ORIGINAL = 1;

const SIMPLES = ['tasks', 'events', 'notes', 'workout_exercises'];

async function main() {
  const db = getDb();

  console.log('— colunas de dono');
  for (const tabela of SIMPLES) {
    await db.execute(
      sql.raw(
        `ALTER TABLE ${tabela} ADD COLUMN IF NOT EXISTS profile_id integer NOT NULL DEFAULT ${DONO_ORIGINAL}`,
      ),
    );
    const { rows } = await db.execute(
      sql.raw(`SELECT count(*)::int AS n FROM ${tabela} WHERE profile_id = ${DONO_ORIGINAL}`),
    );
    console.log(`  ${tabela.padEnd(20)} ${rows[0].n} linhas do perfil ${DONO_ORIGINAL}`);
  }

  // habits é o caso difícil: a chave primária é o id de texto que o usuário
  // escolhe ('academia'), então dois perfis não podem ter o mesmo hábito.
  // A chave passa a ser o par (id, perfil).
  console.log('\n— habits: chave primária vira (id, perfil)');
  await db.execute(
    sql.raw(
      `ALTER TABLE habits ADD COLUMN IF NOT EXISTS profile_id integer NOT NULL DEFAULT ${DONO_ORIGINAL}`,
    ),
  );
  await db.execute(sql`
    DO $$ BEGIN
      IF EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'habits_pkey'
      ) AND NOT EXISTS (
        SELECT 1 FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.conname = 'habits_pkey' AND a.attname = 'profile_id'
      ) THEN
        ALTER TABLE habits DROP CONSTRAINT habits_pkey;
        ALTER TABLE habits ADD CONSTRAINT habits_pkey PRIMARY KEY (id, profile_id);
      END IF;
    END $$;
  `);
  const { rows: pk } = await db.execute(sql`
    SELECT string_agg(a.attname, ', ' ORDER BY a.attnum) AS colunas
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
    WHERE c.conname = 'habits_pkey'
  `);
  console.log(`  chave agora: (${pk[0].colunas})`);

  // settings já tem uma coluna id inteira; ela passa a SER o id do perfil.
  // A linha 1 que existe vira, sem mover nada, a do perfil 1.
  console.log('\n— settings: uma linha por perfil');
  const { rows: cfg } = await db.execute(sql`SELECT id, display_name, theme FROM settings ORDER BY id`);
  console.log('  linhas:', cfg);

  console.log('\n— conferência: sobrou alguma linha sem dono?');
  for (const tabela of [...SIMPLES, 'habits']) {
    const { rows } = await db.execute(
      sql.raw(`SELECT count(*)::int AS n FROM ${tabela} WHERE profile_id IS NULL`),
    );
    console.log(`  ${tabela.padEnd(20)} ${rows[0].n} sem dono`);
  }
}

main();

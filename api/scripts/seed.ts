// ATENÇÃO: este script insere dados FICTÍCIOS (aluguel, internet, mercado,
// tarefas e eventos de exemplo). Ele existiu pra dar o que ver numa base
// vazia, mas o banco agora tem dados REAIS do Gastão — rodar isto de novo
// polui o financeiro com contas que ele não tem.
//
// Só rode contra uma base nova/descartável, e com SEED_FICTICIO=1:
//   SEED_FICTICIO=1 npm run db:seed

// Popula o banco com os mesmos dados de exemplo do protótipo (Main.dc.html),
// só pra você ter algo pra ver assim que conectar o app na API de verdade.
//
// Rodar: npm run db:seed  (precisa de DATABASE_URL configurada no .env)

import { requireDatabaseUrl } from '../src/lib/env';
import { drizzle } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';
import { tasks, habits, events, notes, expenses, settings } from '../src/db/schema';

async function main() {
  if (process.env.SEED_FICTICIO !== '1') {
    throw new Error(
      'Recusado: este seed insere dados ficticios e o banco tem dados reais. ' +
        'Se e mesmo isso que voce quer, rode com SEED_FICTICIO=1.',
    );
  }

  const db = drizzle(neon(requireDatabaseUrl()));

  await db.insert(tasks).values([
    { title: 'Consolidar base Scanntech — Farol Sellout', category: 'trabalho', dueDate: '2026-09-12', done: false },
    { title: 'Revisar DQ do Nielsen Market Track', category: 'trabalho', dueDate: '2026-09-13', done: false },
    { title: 'Exercício lista 3 — Estrutura de Dados', category: 'faculdade', dueDate: '2026-09-14', done: false },
    { title: 'Enviar atestado de matrícula', category: 'faculdade', dueDate: '2026-09-18', done: true },
    { title: 'Pagar mensalidade da academia', category: 'pessoal', dueDate: '2026-09-12', done: false },
  ]);

  await db.insert(habits).values([
    { id: 'academia', name: 'Academia', days: [true, true, false, true, false, false, false] },
    { id: 'estudo', name: 'Estudo FATEC', days: [true, false, false, true, true, false, false] },
  ]);

  await db.insert(events).values([
    { title: 'Reunião com o Túlio — Farol Sellout', type: 'reuniao', date: '2026-09-14', time: '14h' },
    { title: 'Avaliação física', type: 'pessoal', date: '2026-09-16', time: '18h' },
    { title: 'Prova de Estrutura de Dados', type: 'prova', date: '2026-09-17', time: null },
  ]);

  await db.insert(notes).values([
    { title: 'Lista de compras', category: 'pessoal', content: 'Ração do gato, filtro de água, pilha AA, detergente.' },
  ]);

  await db.insert(expenses).values([
    { desc: 'Aluguel', amount: '1200', type: 'fixo' },
    { desc: 'Internet', amount: '120', type: 'fixo' },
    { desc: 'Mercado', amount: '340', type: 'variavel' },
    { desc: 'Uber / 99', amount: '85', type: 'variavel' },
  ]);

  await db.insert(settings).values([{ id: 1, monthlyBudget: '2500', displayName: 'Gastão Victor' }]).onConflictDoNothing();

  console.log('Seed concluído.');
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });

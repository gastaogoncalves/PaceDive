// Cadastra as posições de investimento e o salário do Gastão.
//
// Tudo entra no perfil 1. A tabela `profiles` começa vazia de propósito: o
// primeiro perfil criado pela tela de login recebe id 1 e adota estes dados —
// assim eu não preciso inventar uma senha pra você.
//
// Rodar: npm run db:seed:financas   (apaga investimentos/entradas do perfil 1 e recadastra)

import { requireDatabaseUrl } from '../src/lib/env';
import { drizzle } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';
import { eq } from 'drizzle-orm';
import { incomes, investments } from '../src/db/schema';

const PERFIL = 1;

const INVESTIMENTOS = [
  { institution: 'Banco BV', product: 'CDB', rate: '130% do CDI', amount: '10162.42' },
  { institution: 'Banco BV', product: 'CDB', rate: '120% do CDI', amount: '3020.18' },
  { institution: 'Banco Neon', product: 'CDB', rate: '150% do CDI', amount: '1162.79' },
  { institution: 'Banco Neon', product: 'CDB', rate: '120% do CDI', amount: '1235.21' },
  { institution: 'Banco Neon', product: 'CDB', rate: '120% do CDI', amount: '8318.26' },
  { institution: 'Nubank', product: 'Conta corrente', rate: null, amount: '1650.00' },
];

// Salário recorrente: entra em todo mês a partir daqui, sem redigitar.
const ENTRADAS = [{ desc: 'Salário', amount: '3800.00', recurring: true }];

async function main() {
  const db = drizzle(neon(requireDatabaseUrl()));

  await db.delete(investments).where(eq(investments.profileId, PERFIL));
  await db.insert(investments).values(INVESTIMENTOS.map((i) => ({ ...i, profileId: PERFIL })));

  await db.delete(incomes).where(eq(incomes.profileId, PERFIL));
  await db.insert(incomes).values(ENTRADAS.map((e) => ({ ...e, profileId: PERFIL })));

  const total = INVESTIMENTOS.reduce((s, i) => s + Number(i.amount), 0);
  console.log(`${INVESTIMENTOS.length} posicoes, total investido R$ ${total.toFixed(2)}`);
  console.log(`${ENTRADAS.length} entrada recorrente cadastrada`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });

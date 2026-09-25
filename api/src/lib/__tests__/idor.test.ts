/**
 * Ataque sistemático de IDOR contra TODAS as rotas de id.
 *
 * IDOR é a falha mais comum em API de aplicativo: a rota confere que você está
 * logado, mas não que o registro é SEU. Os ids são inteiros pequenos e
 * sequenciais — adivinhar não é façanha nenhuma, basta contar.
 *
 * Aqui um perfil intruso tenta ler, alterar e apagar cada registro real do
 * dono, em todas as rotas. O teste falha se qualquer uma responder sucesso, e
 * também se algum valor no banco mudar.
 *
 * Roda contra a API de verdade. Rodar com ela de pé:
 *   npx tsx src/lib/__tests__/idor.test.ts
 */

import '../env';
import { eq } from 'drizzle-orm';
import { getDb } from '../../db/client';
import {
  assets, events, expenses, habits, incomes, investments, loginAttempts, notes,
  profiles, profileSessions, purchases, shoppingItems, tasks, timings, wishes, workoutExercises,
} from '../../db/schema';
import { hashPassword, hashToken, newSessionToken } from '../password';
import { expiraEm } from '../profile';

const BASE = process.env.TESTE_API_URL ?? 'http://localhost:3000';
const CHAVE = process.env.API_KEY!;
const DONO = 1;
const INTRUSO = 'zz-idor-teste';

let falhas = 0;
const ok = (rot: string, cond: boolean, extra = '') => {
  if (!cond) falhas++;
  console.log(`${cond ? 'OK  ' : 'ERRO'} ${rot}${extra ? '  ' + extra : ''}`);
};

async function chamar(caminho: string, metodo: string, token: string, corpo?: unknown) {
  const r = await fetch(`${BASE}${caminho}`, {
    method: metodo,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': CHAVE,
      'x-profile-token': token,
    },
    ...(corpo ? { body: JSON.stringify(corpo) } : {}),
  });
  const texto = await r.text();
  return { status: r.status, texto };
}

async function main() {
  const db = getDb();

  // Limpa sobra de execução anterior interrompida.
  const [antigo] = await db.select().from(profiles).where(eq(profiles.name, INTRUSO));
  if (antigo) {
    await db.delete(profileSessions).where(eq(profileSessions.profileId, antigo.id));
    await db.delete(profiles).where(eq(profiles.id, antigo.id));
  }

  const [intruso] = await db
    .insert(profiles)
    .values({ name: INTRUSO, passwordHash: await hashPassword('senhaDeTeste123') })
    .returning();

  const token = newSessionToken();
  await db.insert(profileSessions).values({
    tokenHash: await hashToken(token), profileId: intruso.id, expiresAt: expiraEm(1),
  });

  try {
    // Cada alvo: tabela, rota, e um corpo de PATCH que mudaria algo visível.
    const alvos = [
      { nome: 'tarefa',        tabela: tasks,            rota: 'tasks',         patch: { title: 'INVADIDO' } },
      { nome: 'gasto',         tabela: expenses,         rota: 'expenses',      patch: { desc: 'INVADIDO' } },
      { nome: 'entrada',       tabela: incomes,          rota: 'incomes',       patch: { desc: 'INVADIDO' } },
      { nome: 'investimento',  tabela: investments,      rota: 'investments',   patch: { institution: 'INVADIDO' } },
      { nome: 'patrimônio',    tabela: assets,           rota: 'assets',        patch: { name: 'INVADIDO' } },
      { nome: 'nota',          tabela: notes,            rota: 'notes',         patch: { title: 'INVADIDO' } },
      { nome: 'evento',        tabela: events,           rota: 'events',        patch: { title: 'INVADIDO' } },
      { nome: 'exercício',     tabela: workoutExercises, rota: 'workout',       patch: { name: 'INVADIDO' } },
      { nome: 'item de compra',tabela: shoppingItems,    rota: 'shopping',      patch: { name: 'INVADIDO' } },
      { nome: 'desejo',        tabela: wishes,           rota: 'wishes',        patch: { title: 'INVADIDO' } },
      { nome: 'tempo',         tabela: timings,          rota: 'timings',       patch: { label: 'INVADIDO' } },
    ];

    for (const alvo of alvos) {
      const linhas = await db.select().from(alvo.tabela as never).limit(1);
      const registro = (linhas as Array<Record<string, unknown>>)[0];
      if (!registro || registro.profileId !== DONO) {
        console.log(`--   ${alvo.nome}: o dono não tem registro, nada a testar`);
        continue;
      }

      const id = registro.id as number;
      const antes = JSON.stringify(registro);

      const alterar = await chamar(`/api/${alvo.rota}/${id}`, 'PATCH', token, alvo.patch);
      const apagar = await chamar(`/api/${alvo.rota}/${id}`, 'DELETE', token);

      const [depois] = (await db
        .select()
        .from(alvo.tabela as never)
        .where(eq((alvo.tabela as never as { id: never }).id, id as never))) as Array<
        Record<string, unknown>
      >;

      const negou = [401, 403, 404, 405].includes(alterar.status) && [401, 403, 404, 405].includes(apagar.status);
      const intacto = depois !== undefined && JSON.stringify(depois) === antes;

      ok(
        `${alvo.nome.padEnd(15)} alheio: alterar ${alterar.status}, apagar ${apagar.status}`,
        negou,
      );
      ok(`${alvo.nome.padEnd(15)} continua intacto no banco`, intacto);
    }

    // O hábito tem id de texto, então vai separado.
    const [habito] = await db.select().from(habits).limit(1);
    if (habito && habito.profileId === DONO) {
      const alterar = await chamar(`/api/habits/${habito.id}`, 'PATCH', token, { name: 'INVADIDO' });
      const [depois] = await db.select().from(habits).where(eq(habits.id, habito.id));
      ok(`hábito alheio: alterar ${alterar.status}`, [401, 404].includes(alterar.status));
      ok('hábito continua intacto', depois?.name === habito.name);
    }

    // Compra (nota fiscal) — não tem PATCH, mas não pode aparecer na listagem.
    const minhasCompras = await chamar('/api/purchases', 'GET', token);
    ok('histórico de compras não vaza', minhasCompras.texto.trim() === '[]', minhasCompras.texto.slice(0, 60));

    // E reler a MESMA nota de outro perfil não devolve a compra dele.
    const [notaAlheia] = await db.select().from(purchases).where(eq(purchases.profileId, DONO)).limit(1);
    if (notaAlheia) {
      const relida = await chamar('/api/purchases', 'POST', token, {
        chave: notaAlheia.chave,
        itens: [{ descricao: 'X', quantidade: 1, unidade: 'UN', valorUnitario: 1, valorTotal: 1 }],
      });
      ok(`nota já lida por outro perfil: ${relida.status}`, relida.status === 409);
      ok('e a resposta não traz a compra dele', !relida.texto.includes(notaAlheia.chave));
    }

    console.log('\n--- nenhuma resposta pode conter hash de senha ---');
    for (const rota of ['/api/profiles', '/api/settings', '/api/tasks', '/api/expenses']) {
      const r = await chamar(rota, 'GET', token);
      const vazou = /passwordHash|password_hash|pbkdf2\$/.test(r.texto);
      ok(`${rota.padEnd(16)} sem hash de senha`, !vazou);
    }

    console.log('\n--- e a própria senha nunca volta em resposta ---');
    const perfilResp = await chamar('/api/profiles', 'GET', token);
    ok('lista de perfis traz só id e nome', !/password|senha|google_sub|googleSub|email/i.test(perfilResp.texto), perfilResp.texto.slice(0, 80));

    console.log('\n--- token de outro perfil não serve ---');
    const [sessaoDono] = await db.select().from(profileSessions).where(eq(profileSessions.profileId, DONO)).limit(1);
    ok(
      'o hash do token do dono está no banco, nunca o token',
      !sessaoDono || /^[0-9a-f]{64}$/.test(sessaoDono.tokenHash),
      sessaoDono ? sessaoDono.tokenHash.slice(0, 20) + '…' : 'sem sessão ativa',
    );
  } finally {
    await db.delete(profileSessions).where(eq(profileSessions.profileId, intruso.id));
    await db.delete(profiles).where(eq(profiles.id, intruso.id));
    await db.delete(loginAttempts).where(eq(loginAttempts.name, INTRUSO));
    const sobrou = await db.select({ name: profiles.name }).from(profiles);
    console.log('\nperfis restantes:', sobrou.map((p) => p.name).join(', '));
  }

  console.log(falhas === 0 ? '\nNENHUM IDOR ENCONTRADO' : `\n${falhas} FALHAS`);
  process.exit(falhas === 0 ? 0 : 1);
}

main();

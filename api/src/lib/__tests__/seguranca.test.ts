/**
 * Prova de isolamento: um perfil não alcança os dados do outro.
 *
 * Roda contra a API DE VERDADE (localhost), com dois perfis reais, porque o
 * que interessa aqui não é se a função filtra — é se a rota inteira, com
 * header, sessão e consulta, nega o acesso. Teste de unidade não pegaria uma
 * rota que simplesmente esqueceu de chamar o filtro.
 *
 * O perfil de teste é apagado no fim, inclusive se algum caso falhar.
 *
 * Rodar com a API local de pé:  npx tsx src/lib/__tests__/seguranca.test.ts
 */

// As respostas aqui são JSON de forma livre, inspecionado campo a campo pra
// ver o que VAZOU — tipar isso esconderia justamente o que o teste procura.
/* eslint-disable @typescript-eslint/no-explicit-any */

import '../env';
import { eq, inArray, like, or } from 'drizzle-orm';
import { getDb } from '../../db/client';
import { profiles, profileSessions, tasks, expenses, notes, loginAttempts } from '../../db/schema';
import { hashPassword } from '../password';

const BASE = process.env.TESTE_API_URL ?? 'http://localhost:3000';
const CHAVE = process.env.API_KEY!;

const INTRUSO = 'zz-teste-seguranca';

// As travas que o teste aciona: a do perfil de teste e a por endereço (o
// login também trava por IP, e aqui todo pedido sai do mesmo).
const travasDoTeste = or(
  inArray(loginAttempts.name, [INTRUSO, INTRUSO.toLowerCase()]),
  like(loginAttempts.name, 'ip:%'),
);
const SENHA_INTRUSO = 'senhaDeTeste123';

let falhas = 0;
const ok = (rot: string, cond: boolean, extra = '') => {
  if (!cond) falhas++;
  console.log(`${cond ? 'OK  ' : 'ERRO'} ${rot}${extra ? '  ' + extra : ''}`);
};

type Resposta = { status: number; corpo: any };

async function chamar(
  caminho: string,
  opcoes: { metodo?: string; token?: string | null; corpo?: unknown; semChave?: boolean } = {},
): Promise<Resposta> {
  const r = await fetch(`${BASE}${caminho}`, {
    method: opcoes.metodo ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(opcoes.semChave ? {} : { 'x-api-key': CHAVE }),
      ...(opcoes.token ? { 'x-profile-token': opcoes.token } : {}),
    },
    ...(opcoes.corpo ? { body: JSON.stringify(opcoes.corpo) } : {}),
  });
  const texto = await r.text();
  let corpo: any = texto;
  try {
    corpo = JSON.parse(texto);
  } catch {
    // resposta sem JSON — fica o texto cru
  }
  return { status: r.status, corpo };
}

async function main() {
  const db = getDb();
  let idIntruso: number | null = null;

  try {
    console.log('--- a API exige a chave do aplicativo ---');
    const semChave = await chamar('/api/tasks', { semChave: true });
    ok('sem x-api-key responde 401', semChave.status === 401, `veio ${semChave.status}`);

    console.log('\n--- com a chave, mas SEM sessão (era a brecha grave) ---');
    const semSessao = await chamar('/api/tasks');
    ok(
      'sem token de perfil responde 401, e não os dados do perfil 1',
      semSessao.status === 401,
      `veio ${semSessao.status}`,
    );
    ok('e não vaza nenhuma tarefa no corpo', !Array.isArray(semSessao.corpo));

    const gastosSemSessao = await chamar('/api/expenses');
    ok('o mesmo vale pro financeiro', gastosSemSessao.status === 401, `veio ${gastosSemSessao.status}`);

    console.log('\n--- o proxy da SEFAZ não é de uso livre ---');
    // Quem extrai a chave do APK nao pode usar o servidor do Gastao pra
    // consultar nota fiscal: a consulta custa, e quem paga e ele.
    const proxy = await chamar('/api/nfce', {
      metodo: 'POST',
      corpo: { url: 'https://www.nfce.fazenda.sp.gov.br/qrcode?p=1' },
    });
    ok('consultar nota sem sessão responde 401', proxy.status === 401, `veio ${proxy.status}`);

    console.log('\n--- token inventado não passa ---');
    const tokenFalso = await chamar('/api/tasks', { token: 'a'.repeat(43) });
    ok('token forjado responde 401', tokenFalso.status === 401, `veio ${tokenFalso.status}`);

    console.log('\n--- cadastro aberto, mas com teto por dia ---');
    // O cadastro é aberto (quem usa o site precisa se registrar); o que o
    // segura é o teto de cadastros por dia. Aqui vale 201 (criou) ou 429
    // (teto do dia já cheio) — nunca outra coisa.
    const semLogin = await chamar('/api/profiles', {
      metodo: 'POST',
      semChave: true,
      corpo: { name: INTRUSO, password: SENHA_INTRUSO },
    });
    ok(
      'cadastro sem login: cria ou barra pelo teto',
      semLogin.status === 201 || semLogin.status === 429,
      `veio ${semLogin.status}`,
    );
    const criadoPelaApi = semLogin.status === 201;

    console.log('\n--- a lista de perfis não é pública ---');
    // A rota responde 200 por compatibilidade com o APK antigo, que trava se
    // ela falhar. O que importa é que NOME NENHUM saia dela sem sessão.
    const lista = await chamar('/api/profiles');
    const nomesVazados = Array.isArray(lista.corpo)
      ? lista.corpo.map((p: any) => p.name).filter((n: string) => n)
      : ['(resposta não é lista)'];
    ok(
      'GET /api/profiles sem sessão não entrega nome nenhum',
      nomesVazados.length === 0,
      `vazou: ${JSON.stringify(nomesVazados)}`,
    );

    const existe = await chamar('/api/auth/existe');
    ok('mas /api/auth/existe responde', existe.status === 200, `veio ${existe.status}`);
    ok(
      'e entrega só um booleano, sem nome nenhum',
      typeof existe.corpo?.existe === 'boolean' && Object.keys(existe.corpo).length === 1,
      JSON.stringify(existe.corpo),
    );

    console.log('\n--- o intruso tem perfil e entra pela API ---');
    // Se o teto do dia barrou o cadastro acima, o perfil nasce direto na
    // tabela: o que este teste mede é o isolamento DEPOIS de entrar.
    const [inserido] = criadoPelaApi
      ? await db.select().from(profiles).where(eq(profiles.name, INTRUSO))
      : await db
          .insert(profiles)
          .values({ name: INTRUSO, passwordHash: await hashPassword(SENHA_INTRUSO) })
          .returning();
    idIntruso = inserido.id;
    ok('perfil de teste criado', Boolean(idIntruso));

    const entrou = await chamar('/api/auth/login', {
      metodo: 'POST',
      corpo: { name: INTRUSO, password: SENHA_INTRUSO },
    });
    ok('login do intruso funciona', entrou.status === 200, `veio ${entrou.status}`);
    const tokenIntruso: string = entrou.corpo?.token;

    console.log('\n--- o site: sem a chave do app, a sessão é o que abre ---');
    // A versão web não carrega a chave (ela seria pública no JavaScript).
    // Então sem chave: login funciona, e com o token os dados abrem — os do
    // próprio perfil, pelas mesmas rotas e o mesmo isolamento do APK.
    const pelaWeb = await chamar('/api/auth/login', {
      metodo: 'POST',
      semChave: true,
      corpo: { name: INTRUSO, password: SENHA_INTRUSO },
    });
    ok('login sem chave funciona', pelaWeb.status === 200, `veio ${pelaWeb.status}`);
    const tarefasPelaWeb = await chamar('/api/tasks', { semChave: true, token: pelaWeb.corpo?.token });
    ok(
      'sem chave, com sessão, lê as próprias tarefas (vazias)',
      tarefasPelaWeb.status === 200 && Array.isArray(tarefasPelaWeb.corpo) && tarefasPelaWeb.corpo.length === 0,
      `veio ${tarefasPelaWeb.status}`,
    );
    const nfceSemChave = await chamar('/api/nfce', {
      metodo: 'POST',
      semChave: true,
      corpo: { url: 'https://www.nfce.fazenda.sp.gov.br/qrcode?p=1' },
    });
    ok('sem chave e sem sessão, o proxy da SEFAZ recusa', nfceSemChave.status === 401, `veio ${nfceSemChave.status}`);

    console.log('\n--- O TESTE CENTRAL: o intruso vê os dados do Gastão? ---');
    const tarefasIntruso = await chamar('/api/tasks', { token: tokenIntruso });
    ok(
      'lista de tarefas do intruso vem VAZIA',
      Array.isArray(tarefasIntruso.corpo) && tarefasIntruso.corpo.length === 0,
      `veio ${JSON.stringify(tarefasIntruso.corpo).slice(0, 80)}`,
    );

    for (const rota of ['/api/expenses', '/api/incomes', '/api/investments', '/api/notes', '/api/habits', '/api/workout', '/api/assets', '/api/purchases']) {
      const r = await chamar(rota, { token: tokenIntruso });
      ok(`${rota} vem vazio pro intruso`, Array.isArray(r.corpo) && r.corpo.length === 0, `${r.corpo?.length ?? '?'} itens`);
    }

    console.log('\n--- e as configurações? (tema, foto, orçamento) ---');
    const cfg = await chamar('/api/settings', { token: tokenIntruso });
    ok(
      'o intruso NÃO recebe o nome de exibição do Gastão',
      cfg.corpo?.displayName !== 'Gastão Victor',
      `veio "${cfg.corpo?.displayName}"`,
    );

    console.log('\n--- e se ele adivinhar um id? (IDOR) ---');
    const [umaTarefa] = await db.select().from(tasks).where(eq(tasks.profileId, 1)).limit(1);
    if (umaTarefa) {
      const apagar = await chamar(`/api/tasks/${umaTarefa.id}`, { metodo: 'DELETE', token: tokenIntruso });
      ok('apagar tarefa alheia por id responde 404', apagar.status === 404, `veio ${apagar.status}`);

      const ainda = await db.select().from(tasks).where(eq(tasks.id, umaTarefa.id));
      ok('e a tarefa continua lá', ainda.length === 1);
    }

    const [umGasto] = await db.select().from(expenses).where(eq(expenses.profileId, 1)).limit(1);
    if (umGasto) {
      const editar = await chamar(`/api/expenses/${umGasto.id}`, {
        metodo: 'PATCH',
        token: tokenIntruso,
        corpo: { amount: 1 },
      });
      ok('editar gasto alheio por id responde 404', editar.status === 404, `veio ${editar.status}`);

      const [depois] = await db.select().from(expenses).where(eq(expenses.id, umGasto.id));
      ok('e o valor não mudou', depois.amount === umGasto.amount, `${umGasto.amount} -> ${depois.amount}`);
    }

    console.log('\n--- o que o intruso cria fica dele ---');
    const nota = await chamar('/api/notes', {
      metodo: 'POST',
      token: tokenIntruso,
      corpo: { title: 'nota do intruso', category: 'pessoal' },
    });
    ok('nota criada', nota.status === 201, `veio ${nota.status}`);
    if (nota.corpo?.id && idIntruso) {
      const [linha] = await db.select().from(notes).where(eq(notes.id, nota.corpo.id));
      ok(
        'gravada com o dono certo, e não no perfil 1',
        linha?.profileId === idIntruso,
        `profileId=${linha?.profileId}, esperado ${idIntruso}`,
      );
    }

    console.log('\n--- força bruta trava ---');
    let travou = false;
    let ultimaResposta = 0;
    for (let i = 0; i < 9; i++) {
      const r = await chamar('/api/auth/login', {
        metodo: 'POST',
        corpo: { name: INTRUSO, password: 'errada-de-proposito' },
      });
      ultimaResposta = r.status;
      if (r.status === 429) {
        travou = true;
        break;
      }
    }
    ok('depois de várias tentativas erradas, responde 429', travou, `última: ${ultimaResposta}`);

    console.log('\n--- sair invalida o token ---');
    // Solta a trava que o caso anterior acabou de acionar: senão o login
    // legítimo daqui cai no 429 e o teste mede a trava de novo, não o logout.
    await db.delete(loginAttempts).where(travasDoTeste);

    const tokenPraMatar = (
      await chamar('/api/auth/login', { metodo: 'POST', corpo: { name: INTRUSO, password: SENHA_INTRUSO } })
    ).corpo?.token;

    if (tokenPraMatar) {
      await chamar('/api/auth/logout', { metodo: 'POST', token: tokenPraMatar });
      const depoisDeSair = await chamar('/api/tasks', { token: tokenPraMatar });
      ok('token usado depois do logout responde 401', depoisDeSair.status === 401, `veio ${depoisDeSair.status}`);
    } else {
      ok('login pra testar o logout', false, 'travado pela força bruta — esperado');
    }
  } finally {
    console.log('\n--- limpando o perfil de teste ---');
    const [perfil] = await db.select().from(profiles).where(eq(profiles.name, INTRUSO));
    if (perfil) {
      await db.delete(notes).where(eq(notes.profileId, perfil.id));
      await db.delete(tasks).where(eq(tasks.profileId, perfil.id));
      await db.delete(profileSessions).where(eq(profileSessions.profileId, perfil.id));
      await db.delete(profiles).where(eq(profiles.id, perfil.id));
    }
    await db.delete(loginAttempts).where(travasDoTeste);

    const sobrou = await db.select().from(profiles);
    console.log('  perfis restantes:', sobrou.map((p) => p.name).join(', '));
  }

  console.log(falhas === 0 ? '\nISOLAMENTO CONFIRMADO' : `\n${falhas} FALHAS`);
  process.exit(falhas === 0 ? 0 : 1);
}

main();

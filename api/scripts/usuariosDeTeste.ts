// Usuários de teste: cria 3 perfis com dados falsos e confere, pela API de
// verdade, se o app aguenta mais de uma pessoa — dados separados, amizade,
// mensagens, vários usando ao mesmo tempo e a exclusão de conta.
//
// Rodar de dentro de api/ (no PC; a nuvem do Claude não alcança a API):
//   npm run usuarios-teste            cria (ou reaproveita) e testa
//   npm run usuarios-teste -- --apagar   apaga os perfis de teste e tudo deles
//
// Lê o endereço e a chave de mobile/.env. A chave nunca é impressa.
// Nada aqui toca o perfil "Gat": só entra nos perfis de teste.

import { readFileSync } from 'node:fs';
import path from 'node:path';

function lerEnv(): Record<string, string> {
  const arq = path.resolve(__dirname, '../../mobile/.env');
  const out: Record<string, string> = {};
  for (const linha of readFileSync(arq, 'utf8').split(/\r?\n/)) {
    const m = linha.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

const env = { ...lerEnv(), ...process.env } as Record<string, string>;
const BASE = (env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
const CHAVE = env.EXPO_PUBLIC_API_KEY ?? '';
if (!BASE || !CHAVE) {
  console.error('Falta EXPO_PUBLIC_API_URL ou EXPO_PUBLIC_API_KEY em mobile/.env');
  process.exit(1);
}

/** Os perfis de teste. Senhas fixas, pra você conseguir entrar no app. */
const USUARIOS = [
  { nome: 'Ana Teste', senha: 'laranja-rio-4821' },
  { nome: 'Bruno Teste', senha: 'trilha-sol-7310' },
  { nome: 'Carla Teste', senha: 'corrida-mar-2694' },
];
const DESCARTAVEL = { nome: 'Exclusao Teste', senha: 'apagar-ja-5517' };

// ------------------------------------------------------------------ http

const tempos: number[] = [];

async function api<T = unknown>(
  metodo: string,
  rota: string,
  token?: string | null,
  corpo?: unknown,
): Promise<{ status: number; dados: T }> {
  const t0 = Date.now();
  const r = await fetch(BASE + rota, {
    method: metodo,
    headers: {
      'content-type': 'application/json',
      'x-api-key': CHAVE,
      ...(token ? { 'x-profile-token': token } : {}),
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  tempos.push(Date.now() - t0);
  const texto = await r.text();
  let dados: unknown = texto;
  try {
    dados = JSON.parse(texto);
  } catch {
    // resposta sem JSON fica como texto
  }
  return { status: r.status, dados: dados as T };
}

async function ok<T = unknown>(metodo: string, rota: string, token: string, corpo?: unknown): Promise<T> {
  const r = await api<T>(metodo, rota, token, corpo);
  if (r.status >= 300) throw new Error(`${metodo} ${rota} → ${r.status} ${JSON.stringify(r.dados).slice(0, 200)}`);
  return r.dados;
}

async function entrar(nome: string, senha: string): Promise<{ token: string; id: number } | null> {
  const r = await api<{ token: string; profile: { id: number } }>('POST', '/api/auth/login', null, { name: nome, password: senha });
  return r.status === 200 ? { token: r.dados.token, id: r.dados.profile.id } : null;
}

// ------------------------------------------------------------------ datas

const hoje = new Date();
const dia = (delta: number) => {
  const d = new Date(hoje);
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
};

// ------------------------------------------------------------------ dados falsos

const GASTOS = [
  ['Mercado Carrefour', 312.4], ['Uber', 23.9], ['iFood', 54.7], ['Gasolina', 180], ['Farmácia', 42.35],
  ['Padaria', 18.5], ['Cinema', 64], ['Spotify', 21.9], ['Academia', 99.9], ['Luz', 158.2],
  ['Internet', 119.9], ['Restaurante japonês', 132], ['Pet shop', 89.9], ['Roupa', 199.9], ['Estacionamento', 25],
];
const TAREFAS = [
  ['Entregar relatório', 'trabalho'], ['Estudar para a prova', 'faculdade'], ['Pagar o boleto', 'pessoal'],
  ['Trocar o tênis de corrida', 'academia'], ['Ligar pro dentista', 'pessoal'], ['Revisar apresentação', 'trabalho'],
];
const TREINO: [string, string, number, string, number][] = [
  ['Peito', 'Supino reto', 4, '8-10', 40], ['Peito', 'Crucifixo', 3, '12', 14], ['Costas', 'Puxada alta', 4, '10', 45],
  ['Costas', 'Remada curvada', 3, '10', 30], ['Pernas', 'Agachamento', 4, '8', 60], ['Pernas', 'Leg press', 3, '12', 120],
];

async function semear(token: string, i: number) {
  const j = (n: number) => n * (1 + i * 0.15); // cada pessoa com valores um pouco diferentes

  for (let k = 0; k < GASTOS.length * 2; k++) {
    const [desc, valor] = GASTOS[k % GASTOS.length];
    await ok('POST', '/api/expenses', token, {
      desc, amount: Number(j(Number(valor)).toFixed(2)), date: dia(-k * 5), recurring: false,
      type: ['Spotify', 'Academia', 'Internet', 'Luz'].includes(String(desc)) ? 'fixo' : 'variavel',
    });
  }
  await ok('POST', '/api/incomes', token, { desc: 'Salário', amount: j(4200), date: dia(-hoje.getDate() + 5), recurring: true });
  await ok('POST', '/api/incomes', token, { desc: 'Freela', amount: j(650), date: dia(-12), recurring: false });
  await ok('POST', '/api/investments', token, { institution: 'Nubank', product: 'CDB', rate: '100% do CDI', amount: j(1500), appliedAt: dia(-90) });
  await ok('POST', '/api/investments', token, { institution: 'Inter', product: 'LCI', rate: '95% do CDI', amount: j(800), appliedAt: dia(-40) });

  for (const [k, [title, category]] of TAREFAS.entries()) {
    await ok('POST', '/api/tasks', token, { title, category, dueDate: dia(k - 2), done: k % 3 === 0 });
  }
  await ok('POST', '/api/events', token, { title: 'Dentista', type: 'Saúde', date: dia(3), time: '14:00', repeat: 'nenhum' });
  await ok('POST', '/api/events', token, { title: 'Reunião do time', type: 'Trabalho', date: dia(1), time: '09:30', repeat: 'semanal' });
  await ok('POST', '/api/events', token, { title: 'Aniversário da mãe', type: 'Pessoal', date: dia(20), time: null, repeat: 'anual' });
  await ok('POST', '/api/notes', token, { title: 'Ideias de viagem', category: 'pessoal', content: 'Serra da Mantiqueira em julho; ver pousadas.' });
  await ok('POST', '/api/notes', token, { title: 'Resumo da aula', category: 'faculdade', content: 'Estruturas de dados: pilha, fila e árvore.' });
  await ok('POST', '/api/habits', token, { name: 'Academia', days: [false, true, false, true, false, true, false] });
  await ok('POST', '/api/habits', token, { name: 'Ler 20 min', days: [true, true, true, true, true, true, true] });

  for (const [pos, [day, name, sets, reps, weight]] of TREINO.entries()) {
    await ok('POST', '/api/workout', token, { day, name, exerciseId: null, gif: null, sets, reps, position: pos, weight: j(weight) });
  }
  for (const k of [1, 3, 5, 8, 10, 12]) {
    await ok('POST', '/api/workout/logs', token, { day: ['Peito', 'Costas', 'Pernas'][k % 3], date: dia(-k) });
  }

  await ok('POST', '/api/shopping', token, { name: 'Arroz', qty: 1, unit: 'un' });
  await ok('POST', '/api/shopping', token, { name: 'Banana', qty: 6, unit: 'un' });
  await ok('POST', '/api/shopping', token, { name: 'Leite', qty: 2, unit: 'un' });

  // Lugares e medições do Contador (tabelas novas: sem elas, 503 — não para o teste)
  const lugares = [
    { nome: 'Casa', lat: -23.5225 + i * 0.01, lng: -46.1883, raio: 150, setor: 'Casa' },
    { nome: 'Trabalho', lat: -23.5505 + i * 0.01, lng: -46.6333, raio: 200, setor: 'Trabalho' },
  ];
  for (const l of lugares) await api('POST', '/api/lugares', token, l);
  for (const k of [1, 2, 4, 6]) {
    const ms = Math.round(j(32 * 60_000) + k * 47_000);
    await ok('POST', '/api/timings', token, {
      label: k % 2 ? 'Casa → Trabalho' : 'Trabalho → Casa',
      startedAt: new Date(Date.now() - k * 86400_000).toISOString(),
      seconds: Math.round(ms / 1000), millis: ms, mode: 'carro',
    });
  }
}

// ------------------------------------------------------------------ conferências

const resultados: { ok: boolean; texto: string }[] = [];
const conferir = (ok: boolean, texto: string) => {
  resultados.push({ ok, texto });
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${texto}`);
};

async function apagarTudo() {
  for (const u of [...USUARIOS, DESCARTAVEL]) {
    const s = await entrar(u.nome, u.senha);
    if (!s) {
      console.log(`--   ${u.nome}: não existe (ou senha mudou)`);
      continue;
    }
    const r = await api('DELETE', '/api/conta', s.token, { confirmar: 'EXCLUIR' });
    console.log(`${r.status === 200 ? 'OK  ' : 'ERRO'} ${u.nome}: ${r.status === 200 ? 'apagado' : r.status}`);
  }
}

async function main() {
  console.log(`API: ${BASE}\n`);
  if (process.argv.includes('--apagar')) return apagarTudo();

  // 1. Perfis: entra se já existe; senão cria (o 1º sem sessão, os outros
  //    pela sessão do 1º — o teto de cadastros/dia só vale sem sessão).
  const sessoes: { nome: string; senha: string; token: string; id: number; novo: boolean }[] = [];
  for (const u of USUARIOS) {
    let s = await entrar(u.nome, u.senha);
    let novo = false;
    if (!s) {
      const r = await api('POST', '/api/profiles', sessoes[0]?.token ?? null, { name: u.nome, password: u.senha });
      if (r.status !== 201) throw new Error(`não consegui criar ${u.nome}: ${r.status} ${JSON.stringify(r.dados)}`);
      s = await entrar(u.nome, u.senha);
      novo = true;
    }
    if (!s) throw new Error(`não consegui entrar como ${u.nome}`);
    sessoes.push({ ...u, ...s, novo });
  }
  conferir(true, `3 perfis prontos (${sessoes.filter((s) => s.novo).length} criados agora)`);

  // 2. Dados falsos (só em quem ainda não tem — rodar de novo não duplica)
  for (const [i, s] of sessoes.entries()) {
    const tarefas = await ok<unknown[]>('GET', '/api/tasks', s.token);
    if (tarefas.length === 0) await semear(s.token, i);
  }
  conferir(true, 'dados falsos lançados (gastos, entradas, investimentos, tarefas, agenda, notas, hábitos, treino, compras, Contador)');

  const [ana, bruno, carla] = sessoes;

  // 3. Cada um só vê o que é seu
  const gastosAna = await ok<{ id: number; amount: string }[]>('GET', '/api/expenses', ana.token);
  const gastosBruno = await ok<{ id: number }[]>('GET', '/api/expenses', bruno.token);
  const idsAna = new Set(gastosAna.map((g) => g.id));
  conferir(gastosAna.length > 0 && gastosBruno.every((g) => !idsAna.has(g.id)), 'gastos da Ana não aparecem pro Bruno');
  const algumDaAna = gastosAna[0]?.id;
  if (algumDaAna) {
    const r = await api('DELETE', `/api/expenses/${algumDaAna}`, bruno.token);
    const aindaLa = (await ok<{ id: number }[]>('GET', '/api/expenses', ana.token)).some((g) => g.id === algumDaAna);
    conferir(r.status >= 400 || aindaLa, `Bruno não consegue apagar gasto da Ana (resposta ${r.status})`);
  }
  const semSessao = await api('GET', '/api/expenses', null);
  conferir(semSessao.status === 401, `só com a chave do app, sem login, não vê nada (resposta ${semSessao.status})`);

  // 4. Amizade Ana ⇄ Bruno, mensagem e o que a Ana mostra; Carla de fora
  const amigosAna = await api<{ codigo: string; amigos: { perfilId: number }[] }>('GET', '/api/amigos', ana.token);
  if (amigosAna.status === 503) {
    conferir(false, 'amigos: tabelas não existem no banco (SQL de amigos pendente)');
  } else {
    if (!amigosAna.dados.amigos.some((a) => a.perfilId === bruno.id)) {
      await ok('POST', '/api/amigos', bruno.token, { codigo: amigosAna.dados.codigo });
      const pedidos = await ok<{ recebidos: { amizadeId: number; perfilId: number }[] }>('GET', '/api/amigos', ana.token);
      const pedido = pedidos.recebidos.find((p) => p.perfilId === bruno.id);
      if (pedido) await ok('PATCH', `/api/amigos/${pedido.amizadeId}`, ana.token, { acao: 'aceitar' });
    }
    await ok('PUT', '/api/amigos/compartilho', ana.token, { treinos: true, conquistas: true, treinoCopiavel: true });
    await ok('POST', `/api/amigos/conversa/${ana.id}`, bruno.token, { text: 'Bora treinar perna amanhã?' });
    const conversa = await ok<{ text: string }[] | { mensagens: { text: string }[] }>('GET', `/api/amigos/conversa/${bruno.id}`, ana.token);
    const msgs = Array.isArray(conversa) ? conversa : conversa.mensagens ?? [];
    conferir(msgs.some((m) => m.text.includes('perna')), 'Ana recebe a mensagem do Bruno');
    const brunoVeAna = await api('GET', `/api/amigos/perfil/${ana.id}`, bruno.token);
    conferir(brunoVeAna.status === 200, `Bruno (amigo) vê o perfil da Ana (resposta ${brunoVeAna.status})`);
    const carlaVeAna = await api('GET', `/api/amigos/perfil/${ana.id}`, carla.token);
    conferir(carlaVeAna.status === 403, `Carla (não é amiga) NÃO vê o perfil da Ana (resposta ${carlaVeAna.status})`);
    const textoDoPerfil = JSON.stringify(brunoVeAna.dados);
    conferir(!/amount|salário|salario|expenses/i.test(textoDoPerfil), 'o perfil da Ana visto pelo amigo não tem dinheiro');
  }

  // 5. Os três usando ao mesmo tempo (como abrir o app: várias telas de uma vez)
  tempos.length = 0;
  const rotas = ['/api/tasks', '/api/events', '/api/expenses', '/api/incomes', '/api/investments', '/api/workout', '/api/notes', '/api/timings'];
  const inicio = Date.now();
  const respostas = await Promise.all(
    Array.from({ length: 3 }).flatMap(() => sessoes.flatMap((s) => rotas.map((r) => api('GET', r, s.token)))),
  );
  const total = Date.now() - inicio;
  const falhas = respostas.filter((r) => r.status >= 400).length;
  const ordenados = [...tempos].sort((a, b) => a - b);
  const p = (q: number) => ordenados[Math.min(ordenados.length - 1, Math.floor(q * ordenados.length))];
  conferir(
    falhas === 0,
    `${respostas.length} pedidos ao mesmo tempo (3 pessoas) em ${(total / 1000).toFixed(1)} s · ${falhas} falhas · ` +
      `metade em até ${p(0.5)} ms, 95% em até ${p(0.95)} ms`,
  );

  // 6. Excluir conta: cria um perfil descartável, põe dado, apaga, confere
  let desc = await entrar(DESCARTAVEL.nome, DESCARTAVEL.senha);
  if (!desc) {
    await ok('POST', '/api/profiles', ana.token, { name: DESCARTAVEL.nome, password: DESCARTAVEL.senha });
    desc = await entrar(DESCARTAVEL.nome, DESCARTAVEL.senha);
  }
  if (desc) {
    await ok('POST', '/api/tasks', desc.token, { title: 'vai sumir', category: 'pessoal', dueDate: null, done: false });
    const semConfirmar = await api('DELETE', '/api/conta', desc.token, {});
    conferir(semConfirmar.status === 400, `excluir sem confirmar é recusado (resposta ${semConfirmar.status})`);
    const apagou = await api('DELETE', '/api/conta', desc.token, { confirmar: 'EXCLUIR' });
    const depois = await entrar(DESCARTAVEL.nome, DESCARTAVEL.senha);
    const tokenVelho = await api('GET', '/api/tasks', desc.token);
    conferir(
      apagou.status === 200 && !depois && tokenVelho.status === 401,
      `excluir conta apaga o perfil e derruba a sessão (resposta ${apagou.status})`,
    );
  } else {
    conferir(false, 'não consegui criar o perfil descartável pra testar a exclusão');
  }

  // Resumo
  const erros = resultados.filter((r) => !r.ok).length;
  console.log(`\n${erros ? `${erros} conferência(s) falharam` : 'Tudo certo'} · ${resultados.length} conferências\n`);
  console.log('Perfis de teste (entre no app com o nome e a senha):');
  for (const s of sessoes) console.log(`  ${s.nome.padEnd(13)} ${s.senha}`);
  console.log('\nPra apagar tudo depois: npm run usuarios-teste -- --apagar');
  if (erros) process.exit(1);
}

main().catch((e) => {
  console.error(`\nParou: ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});

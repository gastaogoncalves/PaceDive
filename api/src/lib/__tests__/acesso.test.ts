// A porta da API: quem passa com chave, sem chave, e com chave errada.
//
// Existe porque o site (a versão pro iPhone) chama a API SEM a `x-api-key` —
// a chave não pode ir no JavaScript de um site, que é público. A regra que
// substitui a chave é "rota de entrada ou sessão válida", e ela é conferida
// aqui sem banco: tudo que dá pra decidir antes de consultar a sessão.
//
// O caso "sem chave, com token válido" depende do banco e fica no
// seguranca.test.ts, que roda contra a API de verdade.

import { NextRequest } from 'next/server';
import { requireApiKey, veioDoAplicativo } from '@/lib/auth';
import { Unauthorized } from '@/lib/http';

let falhas = 0;
const confere = (rotulo: string, cond: boolean, extra = '') => {
  if (!cond) falhas++;
  console.log(`${cond ? 'OK  ' : 'ERRO'} ${rotulo}${extra ? '  ' + extra : ''}`);
};

const pedido = (caminho: string, headers: Record<string, string> = {}) =>
  new NextRequest(`https://exemplo.test${caminho}`, { headers });

/** O que a porta respondeu: status, "passou", ou o nome do erro lançado. */
async function porta(req: NextRequest): Promise<number | 'passou' | string> {
  try {
    const r = await requireApiKey(req);
    return r ? r.status : 'passou';
  } catch (e) {
    return e instanceof Unauthorized ? 'Unauthorized' : String(e);
  }
}

async function main() {
  process.env.API_KEY = 'chave-certa';
  delete process.env.ALLOW_INSECURE_LOCAL;

  // O APK, como sempre foi.
  confere('app com a chave certa passa', (await porta(pedido('/api/tasks', { 'x-api-key': 'chave-certa' }))) === 'passou');
  confere('chave errada é 401', (await porta(pedido('/api/tasks', { 'x-api-key': 'errada' }))) === 401);
  confere(
    'chave errada não vira "site" nem em rota de entrada',
    (await porta(pedido('/api/auth/login', { 'x-api-key': 'errada' }))) === 401,
  );

  // O site: rotas de entrada abertas…
  for (const rota of ['/api/auth/login', '/api/auth/google', '/api/auth/existe', '/api/auth/logout', '/api/profiles', '/api/app/version']) {
    confere(`sem chave, entrada ${rota} passa`, (await porta(pedido(rota))) === 'passou');
  }
  confere('barra no fim não muda a regra', (await porta(pedido('/api/auth/login/'))) === 'passou');

  // …e todo o resto exige sessão, inclusive rota que nem existe ainda.
  for (const rota of ['/api/tasks', '/api/settings', '/api/expenses/3', '/api/rota-nova-que-alguem-vai-criar']) {
    confere(`sem chave e sem sessão, ${rota} recusa`, (await porta(pedido(rota))) === 'Unauthorized');
  }
  confere(
    'entrada não é prefixo: /api/auth/login-falso recusa',
    (await porta(pedido('/api/auth/login-falso'))) === 'Unauthorized',
  );

  // O manifesto de OTA segue aberto (o expo-updates não manda header nosso).
  confere('updates passa sem nada', (await porta(pedido('/api/updates/manifest'))) === 'passou');

  // Quem é o aplicativo, pras rotas de entrada mais cautelosas (Google).
  confere('veioDoAplicativo com chave certa', veioDoAplicativo(pedido('/', { 'x-api-key': 'chave-certa' })));
  confere('veioDoAplicativo sem chave é falso', !veioDoAplicativo(pedido('/')));
  confere('veioDoAplicativo com chave errada é falso', !veioDoAplicativo(pedido('/', { 'x-api-key': 'x' })));

  // Falha fechada: servidor sem API_KEY não abre nada.
  delete process.env.API_KEY;
  confere('sem API_KEY no servidor: 503', (await porta(pedido('/api/tasks'))) === 503);
  confere('sem API_KEY no servidor, nem a entrada abre', (await porta(pedido('/api/auth/login'))) === 503);
  confere('sem API_KEY, veioDoAplicativo é falso', !veioDoAplicativo(pedido('/', { 'x-api-key': '' })));

  console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo certo');
  process.exit(falhas ? 1 : 0);
}

main();

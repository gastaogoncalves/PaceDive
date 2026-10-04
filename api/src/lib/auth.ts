import { NextRequest, NextResponse } from 'next/server';
import { currentProfileId } from './profile';

// Quem pode bater na API — a porta de fora, antes de qualquer handler.
//
// São dois clientes, e só um deles consegue guardar segredo:
//
// - o APK manda a `x-api-key`. Ela não é login (um usuário só, uso pessoal),
//   mas evita que a API fique aberta a qualquer um que ache o endereço.
// - o site (`/app`, a versão pro iPhone) NÃO manda chave. Tudo que o navegador
//   baixa é público, então uma chave no JavaScript do site seria uma senha
//   escrita na porta — valeria o mesmo que nenhuma, e ainda daria a impressão
//   de proteger alguma coisa.
//
// Sem chave, a regra é a de qualquer site com login: só passam as rotas de
// ENTRADA (as que existem justamente pra quem ainda não tem sessão) e o que
// vier com uma sessão válida. A sessão é conferida aqui mesmo, na porta, e não
// só dentro de cada rota — assim uma rota nova que esqueça de chamar
// `currentProfileId` continua fechada pra quem não tem chave.
//
// FALHA FECHADA: se API_KEY não estiver configurada, a rota responde 503 em vez
// de liberar tudo. Antes ela liberava com um console.warn — bastava esquecer a
// env var no Vercel pro banco ficar público sem ninguém perceber.
// Pra rodar local sem configurar nada, use ALLOW_INSECURE_LOCAL=1 no .env.

/**
 * Respondem sem chave e sem sessão. Cada uma se protege sozinha:
 *
 * - login: trava de força bruta por perfil e por endereço (`tentativas.ts`);
 * - google: conta nova vira perfil NOVO (nunca adota um existente), com
 *   teto de cadastros por dia;
 * - existe: diz só se há algum perfil, nunca quais;
 * - logout: só apaga a sessão cujo token veio junto;
 * - profiles: o primeiro perfil é livre, o resto exige sessão, e a listagem
 *   sem sessão não entrega nome nenhum;
 * - app/version: número de versão, nada pessoal;
 * - relogio/parear: troca um código de 6 dígitos (5 min, uso único, com trava
 *   por endereço) por uma sessão RESTRITA do relógio.
 */
const ROTAS_DE_ENTRADA = new Set([
  '/api/auth/login',
  '/api/auth/google',
  '/api/auth/existe',
  '/api/auth/logout',
  '/api/profiles',
  '/api/app/version',
  '/api/relogio/parear',
]);

export async function requireApiKey(req: NextRequest): Promise<NextResponse | null> {
  const caminho = new URL(req.url).pathname.replace(/\/+$/, '');

  // O expo-updates busca o manifesto sem headers nossos, então essa rota fica
  // fora da trava. Ela só serve bundle público de JS — nenhum dado pessoal.
  if (caminho.startsWith('/api/updates/')) return null;

  // Tiles do mapa: imagem pública do OpenStreetMap repassada com cache (o
  // <Image> do app e o <img> do site não mandam chave nem sessão).
  if (caminho.startsWith('/api/mapa/')) return null;

  // O arquivo do "Baixar resumo" abre no navegador, sem chave nem sessão:
  // quem autoriza é o link assinado (10 min), conferido na própria rota.
  if (caminho.startsWith('/api/exportar/')) return null;

  const expected = process.env.API_KEY;

  if (!expected) {
    if (process.env.ALLOW_INSECURE_LOCAL === '1') return null;
    return NextResponse.json(
      {
        error:
          'API_KEY não configurada no servidor. Defina a variável de ambiente, ' +
          'ou ALLOW_INSECURE_LOCAL=1 se for desenvolvimento local.',
      },
      { status: 503 },
    );
  }

  const provided = req.headers.get('x-api-key');
  if (provided) {
    // Chave errada é recusa, e não "então trata como navegador": quem manda
    // chave está dizendo que é o app, e o app nunca erra a própria chave.
    if (!timingSafeEqual(provided, expected)) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
    return null;
  }

  // Sem chave: o site. Sessão inválida lança `Unauthorized`, que o `route()`
  // transforma em 401. Qualquer outra falha (banco fora do ar) segue como
  // erro de servidor — virar 401 faria o site derrubar uma sessão boa.
  if (ROTAS_DE_ENTRADA.has(caminho)) return null;
  await currentProfileId(req);
  return null;
}

/**
 * O pedido veio do APK (trouxe a chave certa)?
 *
 * Pra rotas de entrada que precisem tratar o site com mais cautela. Hoje
 * nenhuma depende disso (o Google deixou de adotar perfil pelo APK), mas a
 * distinção fica pronta e testada.
 */
export function veioDoAplicativo(req: NextRequest): boolean {
  const expected = process.env.API_KEY;
  const provided = req.headers.get('x-api-key');
  if (!expected) return process.env.ALLOW_INSECURE_LOCAL === '1';
  return Boolean(provided && timingSafeEqual(provided, expected));
}

/** O endereço de quem pediu. No Vercel é o primeiro do `x-forwarded-for`. */
export function enderecoDeQuemPediu(req: NextRequest): string {
  const direto = req.headers.get('x-real-ip');
  if (direto) return direto.trim();
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'desconhecido';
}

// Comparação de tempo constante — evita vazar a chave caractere a caractere
// pelo tempo de resposta. Barato de fazer, então não há motivo pra não fazer.
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

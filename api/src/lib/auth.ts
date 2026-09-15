import { NextRequest, NextResponse } from 'next/server';

// Trava simples por API key — não é login de verdade, só evita que a API fique
// aberta na internet (o app é de uso pessoal, um usuário só).
//
// FALHA FECHADA: se API_KEY não estiver configurada, a rota responde 503 em vez
// de liberar tudo. Antes ela liberava com um console.warn — bastava esquecer a
// env var no Vercel pro banco ficar público sem ninguém perceber.
// Pra rodar local sem configurar nada, use ALLOW_INSECURE_LOCAL=1 no .env.
export function requireApiKey(req: NextRequest): NextResponse | null {
  // O expo-updates busca o manifesto sem headers nossos, então essa rota fica
  // fora da trava. Ela só serve bundle público de JS — nenhum dado pessoal.
  if (new URL(req.url).pathname.startsWith('/api/updates/')) return null;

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
  if (!provided || !timingSafeEqual(provided, expected)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  return null;
}

// Comparação de tempo constante — evita vazar a chave caractere a caractere
// pelo tempo de resposta. Barato de fazer, então não há motivo pra não fazer.
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

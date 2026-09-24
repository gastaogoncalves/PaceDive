import { NextResponse } from 'next/server';
import { route } from '@/lib/http';

// Versão publicada do APK. O app compara com a que está instalada e só mostra
// o botão de atualizar quando há algo novo — em vez de mandar você conferir
// o GitHub na mão.
export const APP_VERSION = '2.11.0';
export const RELEASE_URL = 'https://github.com/gastaogoncalves/rotina-app/releases/latest';

export const GET = route(async () => {
  return NextResponse.json({
    version: APP_VERSION,
    url: RELEASE_URL,
    notes: "Laranja vivo #FC5200 e neutros frios (o bege que deixava tudo marrom saiu), pagina off-white com cartoes brancos, e uma marca minimalista: o anel aberto com o pulso atravessando.",
  });
});

import { NextResponse } from 'next/server';
import { route } from '@/lib/http';

// Versão publicada do APK. O app compara com a que está instalada e só mostra
// o botão de atualizar quando há algo novo — em vez de mandar você conferir
// o GitHub na mão.
export const APP_VERSION = '1.3.0';
export const RELEASE_URL = 'https://github.com/gastaogoncalves/rotina-app/releases/latest';

export const GET = route(async () => {
  return NextResponse.json({
    version: APP_VERSION,
    url: RELEASE_URL,
    notes: 'Login corrigido, microfone de verdade, marca nova, wishlist e lista de compras.',
  });
});

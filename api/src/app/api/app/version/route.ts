import { NextResponse } from 'next/server';
import { route } from '@/lib/http';

// Versão publicada do APK. O app compara com a que está instalada e só mostra
// o botão de atualizar quando há algo novo — em vez de mandar você conferir
// o GitHub na mão.
export const APP_VERSION = '2.3.0';
export const RELEASE_URL = 'https://github.com/gastaogoncalves/rotina-app/releases/latest';

export const GET = route(async () => {
  return NextResponse.json({
    version: APP_VERSION,
    url: RELEASE_URL,
    notes: "Nome novo (PaceDive), icone proprio, desbloqueio por digital, login com Google pela biblioteca nativa, e a auditoria de seguranca: isolamento por perfil, sessao obrigatoria, trava de forca bruta e backup do aparelho desligado.",
  });
});

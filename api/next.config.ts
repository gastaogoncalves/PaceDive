import type { NextConfig } from "next";

// A versão web do app mora em `public/app` (gerada por `npm run web`) e é
// servida em `/app`, pelo mesmo servidor da API.

// Política de conteúdo do site. É ela que dá sentido a guardar a sessão no
// `localStorage`: só roda JavaScript vindo deste endereço, então um script
// injetado de fora não teria como ler o token.
//
// - style 'unsafe-inline': o react-native-web desenha tudo com <style> gerado
//   na hora; sem isso a tela sai sem estilo nenhum. Estilo não executa código.
// - img raw.githubusercontent.com: as animações dos exercícios moram lá.
// - blob:/data:: foto de perfil escolhida e a imagem da câmera.
// - frame-ancestors 'none': ninguém embute o app numa moldura pra roubar toque.
const POLITICA = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://raw.githubusercontent.com https://*.basemaps.cartocdn.com",
  "font-src 'self' data:",
  "connect-src 'self'",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const CABECALHOS_DO_SITE = [
  { key: 'Content-Security-Policy', value: POLITICA },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'same-origin' },
  // Câmera (QR da nota), microfone (ditado) e localização (o Contador fecha
  // a medição ao chegar) só pra este site; o resto, nada.
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=(self)' },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: '/app', headers: CABECALHOS_DO_SITE },
      { source: '/app/:caminho*', headers: CABECALHOS_DO_SITE },
    ];
  },

  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [],
      // `/app` é o próprio app. Só ele: a navegação não muda o endereço, e
      // mandar qualquer `/app/...` pro index.html faria um JavaScript que
      // falta voltar como HTML — erro confuso no lugar de um 404 honesto.
      fallback: [{ source: '/app', destination: '/app/index.html' }],
    };
  },
};

export default nextConfig;

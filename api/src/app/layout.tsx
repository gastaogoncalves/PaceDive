import type { Metadata } from 'next';

// Esse projeto é só API (rotas em src/app/api/**) — sem next/font/google e sem
// landing page, pra não depender de rede externa em build nem carregar nada à toa.
export const metadata: Metadata = {
  title: 'Rotina API',
  description: 'API pessoal do app de rotina — ver /api/health',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}

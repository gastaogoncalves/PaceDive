import type { ReactNode } from 'react';

// Molde das páginas públicas de texto (política de privacidade, exclusão de
// conta) — os links que a Play Store pede. Sem fonte de fora nem script.
export function Pagina({ titulo, atualizada, children }: { titulo: string; atualizada: string; children: ReactNode }) {
  return (
    <main
      style={{
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        maxWidth: 720,
        margin: '0 auto',
        padding: '32px 16px 64px',
        lineHeight: 1.6,
        color: 'var(--foreground)',
      }}
    >
      <p style={{ color: '#FC5200', fontWeight: 700, margin: 0 }}>PaceDive</p>
      <h1 style={{ margin: '4px 0 4px', fontSize: 28 }}>{titulo}</h1>
      <p style={{ opacity: 0.6, marginTop: 0 }}>Atualizada em {atualizada}</p>
      {children}
    </main>
  );
}

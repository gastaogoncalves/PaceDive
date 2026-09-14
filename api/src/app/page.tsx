export default function Home() {
  return (
    <main style={{ fontFamily: 'sans-serif', padding: 24 }}>
      <h1>Rotina API</h1>
      <p>Essa é só a API do app de rotina. Endpoints disponíveis em /api/*.</p>
      <p>
        Checagem rápida: <a href="/api/health">/api/health</a>
      </p>
    </main>
  );
}

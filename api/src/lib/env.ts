import { config } from 'dotenv';

// Carrega as variáveis na mesma ordem que o Next.js usa, e pelo mesmo motivo:
// a CLI do Neon escreve a connection string em `.env.local` (é ela quem manda,
// por ser gerada), enquanto `.env` fica pro que você define à mão.
//
// Os scripts de linha de comando (drizzle-kit, seed) não passam pelo Next, então
// precisam disso explicitamente — `import 'dotenv/config'` sozinho lê só `.env`
// e não enxergaria a DATABASE_URL que o `neon link` acabou de puxar.
config({ path: ['.env.local', '.env'] });

export function requireDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL não configurada.\n' +
        'Rode `neon link --project-id <id> --branch production -y` pra puxar do Neon, ' +
        'ou preencha .env manualmente (veja .env.example).',
    );
  }
  return url;
}

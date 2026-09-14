import { defineConfig } from 'drizzle-kit';
import { requireDatabaseUrl } from './src/lib/env';

const url = requireDatabaseUrl();

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url,
  },
});

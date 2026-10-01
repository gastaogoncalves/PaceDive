// Excluir conta (DELETE /api/conta) tem que apagar TODA tabela que guarda
// dado de perfil. Tabela nova esquecida ali = dado que sobra depois da
// exclusão (a Play Store exige que suma tudo). Este teste quebra nesse caso.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as schema from '@/db/schema';

const rota = readFileSync(path.join(__dirname, '../../app/api/conta/route.ts'), 'utf8');

// Sem dado de perfil (login_attempts é trava por nome) ou apagada pelo
// próprio perfil no fim da rota.
const FORA = new Set(['loginAttempts']);

let falhas = 0;
const tabelas = Object.entries(schema).filter(
  ([, v]) => v && typeof v === 'object' && Symbol.for('drizzle:IsDrizzleTable') in (v as object),
);
for (const [nome] of tabelas) {
  if (FORA.has(nome)) continue;
  const ok = rota.includes(`t.${nome}`);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} excluir conta apaga ${nome}`);
}
if (tabelas.length < 30) {
  falhas++;
  console.log(`ERRO só achei ${tabelas.length} tabelas no schema`);
}
if (falhas) process.exit(1);

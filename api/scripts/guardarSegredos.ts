// Guarda nos segredos do GitHub o que o build do APK precisa (workflow
// .github/workflows/apk.yml). Roda UMA vez, no PC que tem a chave:
//
//   npm run segredos        (de dentro de api/)
//
// O que vai:
//   - ANDROID_KEYSTORE_BASE64: a chave de assinatura (mobile/credentials/),
//   - EXPO_PUBLIC_API_URL, EXPO_PUBLIC_API_KEY, EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
//     (de mobile/.env).
//
// Como fica protegido: o `gh` criptografa cada valor AQUI, no PC, com a chave
// pública do repositório, antes de mandar. Do lado do GitHub não há como ler
// de volta (nem pelo site, nem pela API) — só o build abre, numa máquina
// temporária. Os valores vão pela entrada do `gh`, nunca na linha de comando,
// e este script não imprime nenhum deles.

import { execFileSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import path from 'path';

const REPO = 'gastaogoncalves/pacedive';
const MOBILE = path.resolve(__dirname, '..', '..', 'mobile');
const KEYSTORE = path.join(MOBILE, 'credentials', 'pacedive-release.keystore');
const VARIAVEIS = ['EXPO_PUBLIC_API_URL', 'EXPO_PUBLIC_API_KEY', 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID'];

function lerEnv(): Record<string, string> {
  const arquivo = path.join(MOBILE, '.env');
  const env: Record<string, string> = {};
  if (existsSync(arquivo)) {
    for (const linha of readFileSync(arquivo, 'utf8').split(/\r?\n/)) {
      const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  }
  return env;
}

function guardar(nome: string, valor: string) {
  execFileSync('gh', ['secret', 'set', nome, '--repo', REPO], { input: valor, stdio: ['pipe', 'ignore', 'inherit'] });
  console.log(`guardado: ${nome}`);
}

function main() {
  if (!existsSync(KEYSTORE)) {
    console.error(`Não achei a chave em ${KEYSTORE}`);
    process.exit(1);
  }
  const env = { ...lerEnv(), ...Object.fromEntries(VARIAVEIS.filter((v) => process.env[v]).map((v) => [v, process.env[v]!])) };
  const faltam = VARIAVEIS.filter((v) => !env[v]);
  if (faltam.length) {
    console.error(`Faltam em mobile/.env: ${faltam.join(', ')}`);
    process.exit(1);
  }

  guardar('ANDROID_KEYSTORE_BASE64', readFileSync(KEYSTORE).toString('base64'));
  for (const v of VARIAVEIS) guardar(v, env[v]);

  console.log('\npronto. Daqui pra frente o APK sai pelo GitHub: Actions → APK → Run workflow.');
}

main();

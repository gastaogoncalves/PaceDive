// Publica um APK: avisa o app, cria o release no GitHub e sobe o arquivo.
//
// Existe porque as duas pontas se desencontraram. A rota /api/app/version é
// quem diz ao app "tem versão nova, baixa aqui" — e ela ficou parada em 1.5.0
// por semanas, enquanto oito APKs eram entregues à mão pela pasta Downloads.
// O app deixou de avisar, e o release no GitHub deixou de existir.
//
// Atualizar isso na mão é exatamente o tipo de passo que se esquece e cujo
// esquecimento não dá erro: tudo funciona, só o aviso some.
//
// Rodar depois de compilar o APK:  npm run apk

import { execFileSync } from 'child_process';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';

const RAIZ = path.resolve(__dirname, '..', '..');
const MOBILE = path.join(RAIZ, 'mobile');
const APK_ORIGEM = path.join(
  MOBILE,
  'android/app/build/outputs/apk/release/app-release.apk',
);
const ROTA_VERSAO = path.join(RAIZ, 'api/src/app/api/app/version/route.ts');

function main() {
  const app = JSON.parse(readFileSync(path.join(MOBILE, 'app.json'), 'utf8')).expo;
  const versao: string = app.version;
  const nome: string = app.name;
  const notas = process.argv.slice(2).join(' ') || `Versão ${versao} do ${nome}.`;

  if (!existsSync(APK_ORIGEM)) {
    console.error(`APK não encontrado em ${APK_ORIGEM}`);
    console.error('Compile primeiro: cd mobile/android && ./gradlew assembleRelease');
    process.exit(1);
  }

  // 1. A rota que o app consulta.
  const rota = readFileSync(ROTA_VERSAO, 'utf8')
    .replace(/export const APP_VERSION = '[^']*';/, `export const APP_VERSION = '${versao}';`)
    // Aspas simples OU duplas: a própria substituição grava com aspas duplas
    // (JSON.stringify), então da segunda vez em diante o padrão antigo não
    // casava mais — e a troca falhava em silêncio, deixando a nota de uma
    // versão velha na rota que o app lê. Foi o que aconteceu no 2.9.0.
    .replace(/^(\s*)notes: .*$/m, `$1notes: ${JSON.stringify(notas)},`);
  writeFileSync(ROTA_VERSAO, rota);
  console.log(`rota /api/app/version -> ${versao}`);

  // 2. O arquivo, com nome que identifica a versão (o Android guarda vários
  //    downloads na mesma pasta, e "app-release.apk" vira um monte de cópias
  //    indistinguíveis).
  const nomeArquivo = `${nome}-${versao}.apk`;
  const destino = path.join(RAIZ, nomeArquivo);
  copyFileSync(APK_ORIGEM, destino);

  // 3. O release no GitHub. É de lá que o celular baixa, sem precisar do PC.
  const tag = `v${versao}`;
  try {
    execFileSync('gh', ['release', 'view', tag], { stdio: 'ignore' });
    console.log(`release ${tag} já existe — subindo o APK por cima`);
    execFileSync('gh', ['release', 'upload', tag, destino, '--clobber'], { stdio: 'inherit' });
  } catch {
    execFileSync(
      'gh',
      ['release', 'create', tag, destino, '--title', `${nome} ${tag}`, '--notes', notas],
      { stdio: 'inherit' },
    );
  }

  console.log(`\npublicado: ${nome} ${tag}`);
  console.log('falta: commit + push na main (o Vercel publica sozinho e o app passa a avisar)');
}

main();

// Gera o app do relógio e instala no Galaxy Watch, num comando só.
//
// Rodar (da pasta api/, no PC):
//   npm run relogio -- 192.168.0.23:5555      (o endereço que o relógio mostra
//                                              em Opções do desenvolvedor →
//                                              Depurar por Wi-Fi)
//   npm run relogio                           (só gera o APK, sem instalar)
//
// Precisa do Android Studio instalado (ele traz o Android SDK e o `adb`).
// Confere tudo antes e diz o que falta, em vez de falhar no meio.

import { execFileSync, spawnSync } from 'child_process';
import { existsSync, readdirSync, writeFileSync } from 'fs';
import os from 'os';
import path from 'path';

const RAIZ = path.resolve(__dirname, '..', '..');
const WATCH = path.join(RAIZ, 'watch');
const WIN = process.platform === 'win32';

function falhar(msg: string): never {
  console.error(`\n✗ ${msg}\n`);
  process.exit(1);
}

/** Onde o Android Studio costuma pôr o SDK, se ANDROID_HOME não estiver definido. */
function acharSdk(): string | null {
  const candidatos = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    WIN ? path.join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk') : null,
    path.join(os.homedir(), 'Library', 'Android', 'sdk'), // Mac
    path.join(os.homedir(), 'Android', 'Sdk'), // Linux
  ].filter((c): c is string => !!c);
  return candidatos.find((c) => existsSync(c)) ?? null;
}

function main() {
  const endereco = process.argv[2];

  // 1. O SDK. Sem ele, nada compila — e o erro do Gradle é críptico.
  const sdk = acharSdk();
  if (!sdk) falhar('Android SDK não encontrado. Instale o Android Studio (developer.android.com/studio) e abra ele uma vez.');
  console.log(`✓ Android SDK: ${sdk}`);

  // O Gradle acha o SDK por este arquivo (fica fora do git).
  const local = path.join(WATCH, 'local.properties');
  if (!existsSync(local)) {
    writeFileSync(local, `sdk.dir=${sdk.replace(/\\/g, '\\\\')}\n`);
    console.log('✓ criado watch/local.properties');
  }

  const adb = path.join(sdk, 'platform-tools', WIN ? 'adb.exe' : 'adb');
  if (endereco && !existsSync(adb)) falhar('adb não encontrado. No Android Studio: SDK Manager → SDK Tools → Android SDK Platform-Tools.');

  // 2. Conectar antes de compilar: se o relógio não responde, melhor saber já.
  if (endereco) {
    console.log(`… conectando no relógio ${endereco} (aceite o aviso na tela dele)`);
    const r = spawnSync(adb, ['connect', endereco], { encoding: 'utf8' });
    const saida = `${r.stdout}${r.stderr}`;
    if (!/connected/.test(saida)) {
      falhar(
        `Não conectou no relógio: ${saida.trim()}\n` +
          '  Confira: mesmo Wi-Fi, "Depurar por Wi-Fi" ligado, e o endereço atual (ele muda ao religar).',
      );
    }
    console.log('✓ relógio conectado');
  }

  // 3. Compilar.
  console.log('… gerando o app do relógio (a primeira vez demora uns minutos)');
  const gradlew = path.join(WATCH, WIN ? 'gradlew.bat' : 'gradlew');
  execFileSync(gradlew, ['assembleRelease'], { cwd: WATCH, stdio: 'inherit', shell: WIN });

  const pasta = path.join(WATCH, 'app', 'build', 'outputs', 'apk', 'release');
  const apk = readdirSync(pasta).find((f) => f.endsWith('.apk'));
  if (!apk) falhar(`APK não apareceu em ${pasta}`);
  const caminho = path.join(pasta, apk);
  console.log(`✓ APK: ${caminho}`);

  // 4. Instalar (-r: por cima da versão anterior, mantendo a sessão pareada).
  if (endereco) {
    console.log('… instalando no relógio');
    execFileSync(adb, ['-s', endereco, 'install', '-r', caminho], { stdio: 'inherit' });
    console.log('\n✓ Pronto: abra o PaceDive no relógio.');
  } else {
    console.log('\nSem endereço do relógio: só gerei o APK. Pra instalar: npm run relogio -- <endereço>');
  }
}

main();

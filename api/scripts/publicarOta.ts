// Publica um bundle OTA: exporta o app, copia pro servidor de updates e
// carimba a data.
//
// O carimbo é a razão deste script existir. O expo-updates só instala um
// manifesto MAIS NOVO que o update em execução; sem uma data real de
// publicação, o app baixa o manifesto, compara, conclui que é antigo e diz
// "tudo em dia" — sem erro nenhum na tela. Já aconteceu uma vez.
//
// Rodar: npm run ota            (da pasta api/)

import { execSync } from 'child_process';
import { cpSync, existsSync, readFileSync, rmSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';

const RAIZ = path.resolve(__dirname, '..', '..');
const MOBILE = path.join(RAIZ, 'mobile');
const DIST = path.join(MOBILE, 'dist');

function main() {
  const appJson = JSON.parse(readFileSync(path.join(MOBILE, 'app.json'), 'utf8'));
  const versao: string = appJson.expo.version;
  const runtime: string = String(appJson.expo.runtimeVersion);

  console.log(`publicando ${versao} no runtime ${runtime}`);

  // O runtime é o contrato com o lado NATIVO. Se ele mudou, o APK instalado
  // não recebe este bundle — precisa de instalação nova, e é melhor saber
  // agora do que descobrir pelo silêncio do botão de atualizar.
  const destino = path.join(RAIZ, 'api', 'public', 'updates', runtime);
  if (!existsSync(destino)) {
    console.log(`  aviso: runtime ${runtime} é novo — só chega em quem instalar o APK novo`);
  }

  // A versão entra no PRÓPRIO bundle, antes de exportar.
  //
  // Ler a versão em tempo de execução exigiria expo-constants, que é módulo
  // nativo: instalar um só pra mostrar um número obrigaria a gerar APK novo —
  // o contrário do que a atualização OTA existe pra evitar. Gravada no código,
  // a versão viaja junto com o JavaScript e está sempre certa.
  writeFileSync(
    path.join(MOBILE, 'src', 'versao.ts'),
    [
      '// GERADO por api/scripts/publicarOta.ts — não editar à mão.',
      '//',
      '// A versão do JavaScript em execução. Difere da versão do pacote',
      '// instalado (expo-application) sempre que houve atualização OTA.',
      `export const VERSAO = '${versao}';`,
      `export const PUBLICADO_EM = '${new Date().toISOString()}';`,
      '',
    ].join('\n'),
  );

  rmSync(DIST, { recursive: true, force: true });
  execSync('npx expo export --platform android', { cwd: MOBILE, stdio: 'inherit' });

  rmSync(destino, { recursive: true, force: true });
  mkdirSync(destino, { recursive: true });
  cpSync(DIST, destino, { recursive: true });

  const carimbo = { versao, createdAt: new Date().toISOString() };
  writeFileSync(path.join(destino, 'publicado.json'), `${JSON.stringify(carimbo, null, 2)}\n`);

  console.log(`pronto: ${versao} carimbado em ${carimbo.createdAt}`);
  console.log('falta subir a API (vercel --prod) pro celular enxergar');
}

main();

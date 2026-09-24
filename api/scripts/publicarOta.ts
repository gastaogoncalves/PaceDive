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

// As variáveis que vão DENTRO do pacote.
//
// O Expo grava estes valores no JavaScript na hora de exportar. Sem eles o
// pacote sai achando que não existe API — e o app, ao receber a atualização,
// cai no modo offline de exemplo: pra quem abre, parece que todos os dados
// sumiram. Localmente eles vêm de mobile/.env; numa sessão na nuvem, que não
// tem esse arquivo (ele não vai pro git), vêm das variáveis do ambiente.
//
// Por isso a conferência vem ANTES de qualquer escrita: uma publicação
// barrada não pode deixar versão gravada nem pasta apagada pela metade.
const OBRIGATORIAS = [
  'EXPO_PUBLIC_API_URL',
  'EXPO_PUBLIC_API_KEY',
  // Sem esta o botão "Entrar com Google" some do app, em silêncio.
  'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID',
];

function variaveisDoPacote(): Record<string, string> {
  const achadas: Record<string, string> = {};
  const arquivo = path.join(MOBILE, '.env');
  if (existsSync(arquivo)) {
    for (const linha of readFileSync(arquivo, 'utf8').split('\n')) {
      const i = linha.indexOf('=');
      if (i <= 0 || linha.trimStart().startsWith('#')) continue;
      const chave = linha.slice(0, i).trim();
      const valor = linha.slice(i + 1).trim();
      if (valor) achadas[chave] = valor;
    }
  }
  // O ambiente vence o arquivo — é assim que o próprio Expo decide.
  for (const chave of OBRIGATORIAS) {
    if (process.env[chave]) achadas[chave] = process.env[chave]!;
  }
  return achadas;
}

function conferirVariaveis() {
  const achadas = variaveisDoPacote();
  const faltando = OBRIGATORIAS.filter((c) => !achadas[c]);
  if (faltando.length === 0) return;

  console.error('');
  console.error('PUBLICAÇÃO BARRADA — faltam variáveis que vão dentro do pacote:');
  for (const c of faltando) console.error(`  - ${c}`);
  console.error('');
  console.error('Sem elas o app instalado cairia no modo offline e pareceria ter');
  console.error('perdido todos os dados. Localmente: confira mobile/.env.');
  console.error('Numa sessão na nuvem: adicione-as nas variáveis do ambiente em');
  console.error('claude.ai/code e comece uma sessão NOVA (as já abertas não releem).');
  process.exit(1);
}


function main() {
  conferirVariaveis();

  // `npm run ota -- --conferir`: só a conferência, sem publicar nada. Serve
  // pra uma sessão na nuvem saber se o ambiente está pronto ANTES de tentar.
  if (process.argv.includes('--conferir')) {
    console.log('ambiente pronto: as variáveis do pacote estão todas lá');
    return;
  }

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
  // O Vercel está ligado ao GitHub: o push na main é a publicação. Não há
  // mais `vercel --prod` — ele deixou de funcionar quando o diretório raiz do
  // projeto passou a ser `api/`, e é isso que deixa uma sessão na nuvem
  // publicar sem ter token do Vercel.
  console.log('falta: commit + push na main (o Vercel publica sozinho em ~1 min)');
}

main();

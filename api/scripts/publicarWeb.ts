// Publica a versão web do app (a do iPhone): exporta o app pro navegador e
// copia pra `api/public/app`, de onde o próprio servidor da API a entrega em
// `<endereço da API>/app`.
//
// Mesmo servidor de propósito: o site chama a API no próprio endereço, então
// não há CORS a configurar nem outro domínio a manter — e nenhum outro site
// consegue ler as respostas da API pelo navegador.
//
// Rodar: npm run web            (da pasta api/)
//        npm run web -- --conferir   (só confere o ambiente)

import { execSync } from 'child_process';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'fs';
import path from 'path';

const RAIZ = path.resolve(__dirname, '..', '..');
const MOBILE = path.join(RAIZ, 'mobile');
const SAIDA = path.join(MOBILE, 'web-build');
const DESTINO = path.join(RAIZ, 'api', 'public', 'app');
const BASE = '/app';

// Lê mobile/.env e deixa o ambiente vencer — como o próprio Expo decide.
function variaveis(): Record<string, string> {
  const achadas: Record<string, string> = {};
  const arquivo = path.join(MOBILE, '.env');
  if (existsSync(arquivo)) {
    for (const linha of readFileSync(arquivo, 'utf8').split('\n')) {
      const i = linha.indexOf('=');
      if (i <= 0 || linha.trimStart().startsWith('#')) continue;
      const valor = linha.slice(i + 1).trim();
      if (valor) achadas[linha.slice(0, i).trim()] = valor;
    }
  }
  for (const [chave, valor] of Object.entries(process.env)) {
    if (chave.startsWith('EXPO_PUBLIC_') && valor) achadas[chave] = valor;
  }
  return achadas;
}

function conferir(vars: Record<string, string>) {
  // O site não PRECISA de variável nenhuma: o endereço da API é o dele mesmo
  // e a chave do app, de propósito, não vai. Só o Google é opcional-importante:
  // sem ele o botão "Entrar com Google" some, em silêncio.
  if (!vars.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID) {
    console.log('  aviso: sem EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID — o site sai sem login com Google');
  }
  // Sem a chave não dá pra provar que ela ficou de fora do pacote.
  if (!vars.EXPO_PUBLIC_API_KEY) {
    console.error('');
    console.error('PUBLICAÇÃO BARRADA — falta EXPO_PUBLIC_API_KEY (de mobile/.env ou do ambiente).');
    console.error('O site não a usa; o script precisa dela só pra conferir que ela NÃO');
    console.error('foi parar dentro do pacote, que qualquer um pode baixar.');
    process.exit(1);
  }
}

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const cheio = path.join(pasta, nome);
    return statSync(cheio).isDirectory() ? arquivos(cheio) : [cheio];
  });
}

/**
 * A chave do app NÃO pode estar no pacote.
 *
 * O `endereco.web.ts` já não a importa, mas o Expo grava no JavaScript toda
 * variável EXPO_PUBLIC_ que algum arquivo mencione — basta alguém, um dia,
 * ler `process.env.EXPO_PUBLIC_API_KEY` num arquivo compartilhado pra ela
 * voltar ao site sem ninguém perceber. Então a conferência é no resultado,
 * byte a byte, e não na intenção.
 */
function garantirSemChave(chave: string) {
  const vazou = arquivos(SAIDA).filter((f) => readFileSync(f).includes(chave));
  if (vazou.length === 0) return;
  console.error('');
  console.error('PUBLICAÇÃO BARRADA — a chave do app apareceu no pacote web:');
  for (const f of vazou) console.error(`  - ${path.relative(MOBILE, f)}`);
  console.error('Algum arquivo usado na web lê EXPO_PUBLIC_API_KEY. Na web o acesso é');
  console.error('pela sessão (veja mobile/src/data/endereco.web.ts).');
  rmSync(SAIDA, { recursive: true, force: true });
  process.exit(1);
}

/**
 * Achata `assets/`: cada arquivo vai pra `assets/<nome>`, sem subpastas.
 *
 * O export web guarda fontes e ícones copiando o caminho de onde vieram —
 * `assets/node_modules/@expo/vector-icons/build/...`. Só que o .gitignore
 * ignora pastas chamadas `node_modules` e `build`, e como a publicação é o
 * push, esses arquivos nunca chegariam ao servidor: o site abriria sem ícone
 * nenhum e na fonte do sistema. Os nomes já trazem o hash do conteúdo, então
 * não colidem; se um dia colidirem, a publicação para em vez de sobrescrever.
 */
function achatarAssets() {
  const pasta = path.join(SAIDA, 'assets');
  if (!existsSync(pasta)) return;

  const trocas: [string, string][] = [];
  const usados = new Set<string>();
  const temporaria = path.join(SAIDA, 'assets-planos');
  mkdirSync(temporaria);

  for (const arquivo of arquivos(pasta)) {
    const nome = path.basename(arquivo);
    if (usados.has(nome)) throw new Error(`dois arquivos chamados ${nome} em assets/`);
    usados.add(nome);
    renameSync(arquivo, path.join(temporaria, nome));
    const relativo = path.relative(pasta, arquivo).split(path.sep).join('/');
    trocas.push([`${BASE}/assets/${relativo}`, `${BASE}/assets/${nome}`]);
  }
  rmSync(pasta, { recursive: true, force: true });
  renameSync(temporaria, pasta);

  // Os mais longos primeiro: nenhum endereço é pedaço de outro trocado antes.
  trocas.sort((a, b) => b[0].length - a[0].length);
  for (const arquivo of arquivos(SAIDA).filter((f) => /\.(js|html|css|json)$/.test(f))) {
    let texto = readFileSync(arquivo, 'utf8');
    for (const [de, para] of trocas) texto = texto.split(de).join(para);
    writeFileSync(arquivo, texto);
  }

  const sobrou = arquivos(SAIDA).filter((f) => readFileSync(f).includes('assets/node_modules'));
  if (sobrou.length > 0) {
    throw new Error(`ainda há referência a assets/node_modules em: ${sobrou.join(', ')}`);
  }
}

// O que transforma o site em "app" na tela de início do iPhone: ícone, nome,
// abrir sem a barra do Safari, cor da barra de status. E `viewport-fit=cover`
// pra ocupar a tela toda — as margens do notch vêm do safe-area-context.
const CABECA = `
    <meta name="theme-color" content="#FFFFFF" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="PaceDive" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="format-detection" content="telephone=no" />
    <link rel="apple-touch-icon" href="${BASE}/apple-touch-icon.png" />
    <link rel="manifest" href="${BASE}/manifest.webmanifest" />`;

const MANIFESTO = {
  name: 'PaceDive',
  short_name: 'PaceDive',
  lang: 'pt-BR',
  start_url: BASE,
  scope: BASE,
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#FFFFFF',
  theme_color: '#FFFFFF',
  icons: [
    { src: `${BASE}/icone-192.png`, sizes: '192x192', type: 'image/png' },
    { src: `${BASE}/icone-512.png`, sizes: '512x512', type: 'image/png' },
  ],
};

function ajustarHtml() {
  const arquivo = path.join(SAIDA, 'index.html');
  let html = readFileSync(arquivo, 'utf8');
  html = html
    .replace('<html lang="en">', '<html lang="pt-BR">')
    .replace(
      /<meta name="viewport" content="[^"]*"\s*\/>/,
      '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />',
    )
    // O template traz a grafia do JSX; em HTML o atributo é com hífen.
    .replace('httpEquiv=', 'http-equiv=')
    .replace('</title>', `</title>${CABECA}`);
  if (!html.includes('apple-touch-icon')) {
    throw new Error('não achei onde pôr os metadados no index.html — o template do Expo mudou?');
  }
  writeFileSync(arquivo, html);

  for (const nome of ['apple-touch-icon.png', 'icone-192.png', 'icone-512.png']) {
    copyFileSync(path.join(MOBILE, 'assets', 'web', nome), path.join(SAIDA, nome));
  }
  writeFileSync(
    path.join(SAIDA, 'manifest.webmanifest'),
    `${JSON.stringify(MANIFESTO, null, 2)}\n`,
  );
}

function main() {
  const vars = variaveis();
  conferir(vars);

  if (process.argv.includes('--conferir')) {
    console.log('ambiente pronto pra publicar o site');
    return;
  }

  rmSync(SAIDA, { recursive: true, force: true });
  execSync(`npx expo export --platform web --output-dir ${path.basename(SAIDA)}`, {
    cwd: MOBILE,
    stdio: 'inherit',
    env: { ...process.env, PACEDIVE_WEB_BASE: BASE },
  });

  garantirSemChave(vars.EXPO_PUBLIC_API_KEY);
  achatarAssets();
  ajustarHtml();

  rmSync(DESTINO, { recursive: true, force: true });
  mkdirSync(DESTINO, { recursive: true });
  cpSync(SAIDA, DESTINO, { recursive: true });
  rmSync(SAIDA, { recursive: true, force: true });

  console.log(`pronto: site em api/public/app (servido em ${BASE})`);
  console.log('falta: commit + push na main (o Vercel publica sozinho em ~1 min)');
}

main();

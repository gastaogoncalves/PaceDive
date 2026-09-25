import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { readFile, stat } from 'fs/promises';
import path from 'path';

// Servidor de updates OTA, protocolo expo-updates v1.
//
// É isto que permite atualizar o app SEM baixar APK: o celular pergunta se há
// bundle novo pro seu runtimeVersion, baixa só o JavaScript e reinicia.
//
// Auto-hospedado de propósito — o EAS Update exigiria conta no Expo, que não
// foi possível criar. O protocolo é aberto, então a própria API serve.
//
// Os arquivos vêm de public/updates/<runtimeVersion>/, gerados por
// `npx expo export` e copiados pra cá.

export const dynamic = 'force-dynamic';

const BASE_URL = process.env.UPDATES_BASE_URL ?? 'https://rotina-api-gats-projects-889c39d0.vercel.app';

/** Hash no formato que o expo-updates espera: base64url de SHA-256. */
function hashBase64Url(buf: Buffer): string {
  return createHash('sha256').update(buf).digest('base64url');
}

const CONTENT_TYPES: Record<string, string> = {
  hbc: 'application/javascript',
  js: 'application/javascript',
  ttf: 'font/ttf',
  otf: 'font/otf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  json: 'application/json',
};

const tipoDe = (ext: string) => CONTENT_TYPES[ext.toLowerCase()] ?? 'application/octet-stream';

interface MetadataArquivo {
  path: string;
  ext: string;
}

export async function GET(req: NextRequest) {
  // O cliente informa a plataforma e o runtime que ele roda; só respondemos
  // update do MESMO runtime, senão o bundle novo pode chamar código nativo
  // que o APK instalado não tem.
  const plataforma = req.headers.get('expo-platform') ?? 'android';
  const runtime = req.headers.get('expo-runtime-version') ?? '1.3.0';

  const raiz = path.join(process.cwd(), 'public', 'updates', runtime);

  let metadata: { fileMetadata: Record<string, { bundle: string; assets: MetadataArquivo[] }> };
  try {
    metadata = JSON.parse(await readFile(path.join(raiz, 'metadata.json'), 'utf8'));
  } catch {
    // Sem bundle pra esse runtime: 204 é a resposta do protocolo pra
    // "nada novo", e o app simplesmente segue com o que já tem.
    return new NextResponse(null, {
      status: 204,
      headers: { 'expo-protocol-version': '1', 'expo-sfv-version': '0' },
    });
  }

  const daPlataforma = metadata.fileMetadata[plataforma];
  if (!daPlataforma) {
    return new NextResponse(null, {
      status: 204,
      headers: { 'expo-protocol-version': '1', 'expo-sfv-version': '0' },
    });
  }

  const urlDe = (rel: string) => `${BASE_URL}/updates/${runtime}/${rel.replace(/\\/g, '/')}`;

  // Tamanho de cada arquivo, por hash. O app compara com o que já tem
  // instalado e mostra só o que vai de fato baixar — fontes e imagens que não
  // mudaram não descem de novo.
  const bytes: Record<string, number> = {};

  const bundleBuf = await readFile(path.join(raiz, daPlataforma.bundle));
  const launchAsset = {
    hash: hashBase64Url(bundleBuf),
    key: path.basename(daPlataforma.bundle).replace(/\.[^.]+$/, ''),
    contentType: 'application/javascript',
    url: urlDe(daPlataforma.bundle),
  };
  bytes[launchAsset.hash] = bundleBuf.length;

  const assets = await Promise.all(
    daPlataforma.assets.map(async (a) => {
      const rel = a.path.replace(/\\/g, '/');
      const buf = await readFile(path.join(raiz, rel));
      const hash = hashBase64Url(buf);
      bytes[hash] = buf.length;
      return {
        hash,
        key: path.basename(rel),
        contentType: tipoDe(a.ext),
        fileExtension: `.${a.ext}`,
        url: urlDe(rel),
      };
    }),
  );

  const publicado = await carimbo(raiz);
  const manifest = {
    // id precisa ser estável pro mesmo bundle: derivar do hash evita o app
    // achar que há update novo a cada requisição e ficar reinstalando.
    id: uuidDoHash(launchAsset.hash),
    createdAt: publicado.createdAt,
    runtimeVersion: runtime,
    launchAsset,
    assets,
    metadata: {},
    // `expoClient` é a config do app que o expo-constants expõe como
    // `Constants.expoConfig`. Sem ela, o app continua lendo a config gravada no
    // APK e mostra a versão antiga mesmo depois de atualizar.
    extra: {
      expoClient: publicado.expoClient,
      // Lido pelo botão "Buscar atualização" (lib/atualizacao.ts no app).
      pacedive: { versao: publicado.versao, bytes },
    },
  };

  const boundary = 'rotina-update-boundary';
  const corpo =
    `--${boundary}\r\n` +
    'Content-Disposition: form-data; name="manifest"\r\n' +
    'Content-Type: application/json\r\n\r\n' +
    `${JSON.stringify(manifest)}\r\n` +
    `--${boundary}--\r\n`;

  return new NextResponse(corpo, {
    status: 200,
    headers: {
      'expo-protocol-version': '1',
      'expo-sfv-version': '0',
      'expo-manifest-filters': '',
      'expo-server-defined-headers': '',
      'cache-control': 'private, max-age=0',
      'content-type': `multipart/mixed; boundary=${boundary}`,
    },
  });
}

/**
 * Quando este bundle foi publicado.
 *
 * NÃO é detalhe: o expo-updates só instala manifesto MAIS NOVO que o update
 * em execução. Isto aqui era `new Date(0)` — 1970 — e como o APK instalado foi
 * compilado depois disso, todo update parecia velho e o app respondia "tudo em
 * dia" sem baixar nada. O sintoma era mudo, porque a resposta é um
 * `isAvailable: false` perfeitamente normal.
 *
 * A data vem do `publicado.json` que o script de publicação escreve. Sem ele,
 * caio no mtime do bundle — estável dentro de um deploy, e por isso seguro:
 * usar `Date.now()` aqui faria o app rebaixar o mesmo bundle pra sempre, já
 * que cada consulta pareceria uma versão nova.
 */
interface Carimbo {
  createdAt: string;
  expoClient: Record<string, unknown> | undefined;
  versao: string | undefined;
}

async function carimbo(raiz: string): Promise<Carimbo> {
  let lido: { createdAt?: unknown; expoClient?: Record<string, unknown>; versao?: unknown } = {};
  try {
    lido = JSON.parse(await readFile(path.join(raiz, 'publicado.json'), 'utf8'));
  } catch {
    // sem carimbo: a data cai no mtime, abaixo
  }

  const createdAt =
    typeof lido.createdAt === 'string' && !Number.isNaN(Date.parse(lido.createdAt))
      ? lido.createdAt
      : await dataDoArquivo(raiz);

  return {
    createdAt,
    expoClient: lido.expoClient,
    versao: typeof lido.versao === 'string' ? lido.versao : undefined,
  };
}

async function dataDoArquivo(raiz: string): Promise<string> {
  try {
    const { mtime } = await stat(path.join(raiz, 'metadata.json'));
    return mtime.toISOString();
  } catch {
    return new Date(0).toISOString();
  }
}

/** UUID v4 determinístico a partir do hash do bundle. */
function uuidDoHash(hash: string): string {
  const h = createHash('md5').update(hash).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

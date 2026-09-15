import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { readFile } from 'fs/promises';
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

  const bundleBuf = await readFile(path.join(raiz, daPlataforma.bundle));
  const launchAsset = {
    hash: hashBase64Url(bundleBuf),
    key: path.basename(daPlataforma.bundle).replace(/\.[^.]+$/, ''),
    contentType: 'application/javascript',
    url: urlDe(daPlataforma.bundle),
  };

  const assets = await Promise.all(
    daPlataforma.assets.map(async (a) => {
      const rel = a.path.replace(/\\/g, '/');
      const buf = await readFile(path.join(raiz, rel));
      return {
        hash: hashBase64Url(buf),
        key: path.basename(rel),
        contentType: tipoDe(a.ext),
        fileExtension: `.${a.ext}`,
        url: urlDe(rel),
      };
    }),
  );

  const manifest = {
    // id precisa ser estável pro mesmo bundle: derivar do hash evita o app
    // achar que há update novo a cada requisição e ficar reinstalando.
    id: uuidDoHash(launchAsset.hash),
    createdAt: new Date(0).toISOString(),
    runtimeVersion: runtime,
    launchAsset,
    assets,
    metadata: {},
    extra: {},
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

/** UUID v4 determinístico a partir do hash do bundle. */
function uuidDoHash(hash: string): string {
  const h = createHash('md5').update(hash).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

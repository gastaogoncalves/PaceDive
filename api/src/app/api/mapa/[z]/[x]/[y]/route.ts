import { NextRequest, NextResponse } from 'next/server';

// GET /api/mapa/:z/:x/:y — um quadradinho (tile) do mapa, do OpenStreetMap.
//
// Antes o app buscava direto na CARTO, que passou a exigir chave: os tiles
// vinham com "API KEY REQUIRED" escrito por cima (print do dono, 04/10).
// Agora o próprio servidor busca no OpenStreetMap — que não pede chave, mas
// exige um app que se identifique e respeite o cache — e devolve com cache
// longo: a CDN do Vercel guarda, e o mesmo tile não é pedido duas vezes.
//
// Fica fora da trava de sessão (auth.ts): só entrega imagem pública de mapa.

const IDENTIDADE = 'PaceDive/1.0 (app pessoal; github.com/gastaogoncalves)';
const FONTES = [
  (z: number, x: number, y: number) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
  // Reserva, se o OSM recusar ou cair.
  (z: number, x: number, y: number) =>
    `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`,
];

type Ctx = { params: Promise<{ z: string; x: string; y: string }> };

export async function GET(_req: NextRequest, { params }: Ctx) {
  const p = await params;
  const z = Number(p.z);
  const x = Number(p.x);
  const y = Number(String(p.y).replace(/\.png$/, ''));
  const limite = 2 ** z;
  if (![z, x, y].every(Number.isInteger) || z < 0 || z > 19 || x < 0 || y < 0 || x >= limite || y >= limite) {
    return NextResponse.json({ error: 'tile inválido' }, { status: 400 });
  }
  for (const fonte of FONTES) {
    try {
      const r = await fetch(fonte(z, x, y), {
        headers: { 'User-Agent': IDENTIDADE },
        signal: AbortSignal.timeout(6000),
      });
      if (!r.ok) continue;
      return new NextResponse(await r.arrayBuffer(), {
        headers: {
          'Content-Type': r.headers.get('content-type') ?? 'image/png',
          'Cache-Control': 'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400',
        },
      });
    } catch {
      // tenta a próxima fonte
    }
  }
  return NextResponse.json({ error: 'mapa indisponível agora' }, { status: 502 });
}

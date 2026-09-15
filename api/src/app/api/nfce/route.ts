import { NextResponse } from 'next/server';
import { parsearNota } from '@/lib/nfceParser';
import { BadRequest, readJson, route, str } from '@/lib/http';

export const dynamic = 'force-dynamic';

/**
 * POST /api/nfce — body: { url }
 *
 * Recebe a URL que o QR do cupom contém, busca na SEFAZ e devolve os itens
 * estruturados. A consulta sai do SERVIDOR, não do celular: assim o parser
 * pode ser corrigido com um deploy quando a SEFAZ mudar o layout, sem
 * ninguém instalar app novo.
 */
export const POST = route(async (req) => {
  const body = await readJson(req);
  const url = str(body, 'url')!;

  let alvo: URL;
  try {
    alvo = new URL(url);
  } catch {
    throw new BadRequest('url inválida');
  }

  // Só domínios de SEFAZ: sem isso o endpoint vira um proxy aberto pra
  // qualquer endereço, inclusive interno (SSRF).
  if (alvo.protocol !== 'https:' || !/(^|\.)fazenda\.[a-z]{2}\.gov\.br$/i.test(alvo.hostname)) {
    throw new BadRequest('só aceito endereços da SEFAZ (fazenda.<uf>.gov.br)');
  }

  const r = await fetch(alvo.toString(), {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36',
      'Accept-Language': 'pt-BR,pt;q=0.9',
    },
    redirect: 'follow',
  });

  if (!r.ok) {
    return NextResponse.json(
      { error: `a SEFAZ respondeu ${r.status}` },
      { status: 502 },
    );
  }

  // Respeita o charset declarado. A SEFAZ-SP manda UTF-8 (conferi nos bytes:
  // "ã" vem como c3 a3), mas outros estados ainda servem ISO-8859-1 — decodificar
  // errado transforma "Cartão" em "CartÃ£o" e isso ia parar no seu histórico.
  const bytes = await r.arrayBuffer();
  const declarado = /charset=([\w-]+)/i.exec(r.headers.get('content-type') ?? '')?.[1]?.toLowerCase();
  const charset = declarado === 'iso-8859-1' || declarado === 'latin1' ? 'iso-8859-1' : 'utf-8';
  const html = new TextDecoder(charset).decode(bytes);

  const nota = parsearNota(html);
  if (nota.itens.length === 0) {
    return NextResponse.json(
      { error: 'não achei itens nessa nota', nota },
      { status: 422 },
    );
  }

  return NextResponse.json(nota);
});

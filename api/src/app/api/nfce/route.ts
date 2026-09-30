import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { purchaseItems, purchases } from '@/db/schema';
import { parsearNota } from '@/lib/nfceParser';
import { BadRequest, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { chaveDaUrl, enriquecerNota, paraComparavel, paraHistorico } from '@/lib/compras';
import { gerarInsights } from '@/lib/insights';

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
  // Exige sessão ANTES de qualquer trabalho.
  //
  // Sem isso, quem extraísse a chave do APK usava o seu servidor como proxy
  // gratuito pra consultar nota fiscal na SEFAZ — sem ver dado seu, mas
  // gastando o seu servidor e batendo na SEFAZ em seu nome. Consulta externa
  // custa; quem paga é você, então quem manda tem que estar logado.
  await currentProfileId(req);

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

  // Os itens já saem entendidos (categoria, marca, preço por litro) e com os
  // insights de preço — mas NADA é gravado aqui. Gravar é POST /api/purchases,
  // depois que você confirma na tela; consultar a nota não deveria ter efeito.
  const itens = enriquecerNota(nota);
  const chave = chaveDaUrl(alvo.toString());
  const insights = await compararComHistorico(req, itens, chave);

  return NextResponse.json({ ...nota, chave, itens, insights });
});

async function compararComHistorico(
  req: Parameters<Parameters<typeof route>[0]>[0],
  itens: ReturnType<typeof enriquecerNota>,
  chaveAtual: string | null,
) {
  try {
    // Aqui o perfil já foi validado na entrada da rota; este try existe pro
    // caso do BANCO falhar — insight é enfeite, a nota tem que aparecer.
    const profileId = await currentProfileId(req);
    const anteriores = await getDb()
      .select({
        cluster: purchaseItems.cluster,
        marca: purchaseItems.marca,
        precoBase: purchaseItems.precoBase,
        valorUnitario: purchaseItems.valorUnitario,
        descricao: purchaseItems.descricao,
        unidade: purchaseItems.unidade,
        date: purchases.date,
        chave: purchases.chave,
      })
      .from(purchaseItems)
      .innerJoin(purchases, eq(purchaseItems.purchaseId, purchases.id))
      .where(eq(purchaseItems.profileId, profileId));

    const historico = anteriores.map(paraHistorico).filter((h) => h !== null);
    return gerarInsights(itens.map(paraComparavel), historico, { chaveAtual });
  } catch {
    // Insight é enfeite: se o histórico não vier, a nota ainda tem que aparecer.
    return [];
  }
}

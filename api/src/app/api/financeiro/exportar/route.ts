import { NextResponse } from 'next/server';
import { BadRequest, readJson, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { assinarLink, nomeDoArquivo, VALIDADE_DO_LINK_MS, type Formato } from '@/lib/resumoArquivo';

// POST /api/financeiro/exportar — body: { mes: 'AAAA-MM', formato: 'pdf'|'html' }
// Devolve um link de 10 minutos pro arquivo do mês. O app abre no navegador,
// que baixa/mostra/compartilha (veja lib/resumoArquivo.ts).
export const POST = route(async (req) => {
  const perfil = await currentProfileId(req);
  const body = await readJson(req);
  const mes = typeof body.mes === 'string' ? body.mes : '';
  if (!/^\d{4}-\d{2}$/.test(mes)) throw new BadRequest('mes precisa estar no formato AAAA-MM');
  const formato: Formato = body.formato === 'html' ? 'html' : 'pdf';
  const segredo = process.env.API_KEY ?? (process.env.ALLOW_INSECURE_LOCAL === '1' ? 'local' : '');
  if (!segredo) throw new Error('API_KEY ausente');
  const token = assinarLink({ perfil, mes, formato, expira: Date.now() + VALIDADE_DO_LINK_MS }, segredo);
  const origem = new URL(req.url).origin;
  return NextResponse.json({ url: `${origem}/api/exportar/${token}`, nome: nomeDoArquivo(mes, formato) });
});

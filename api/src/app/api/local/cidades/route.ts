import { NextResponse } from 'next/server';
import { route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { buscarCidades } from '@/lib/feriados';
import { DADOS_DE_FERIADOS } from '@/lib/feriadosDados';

// GET /api/local/cidades?q=campi — até 20 cidades pelo nome, sem acento
export const GET = route(async (req) => {
  await currentProfileId(req);
  const q = (new URL(req.url).searchParams.get('q') ?? '').slice(0, 60);
  return NextResponse.json(buscarCidades(DADOS_DE_FERIADOS, q));
});

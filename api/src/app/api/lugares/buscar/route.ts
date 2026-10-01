import { NextResponse } from 'next/server';
import { BadRequest, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { buscarEndereco } from '@/lib/geocodificar';

// GET /api/lugares/buscar?q=fatec mogi&lat=&lng= — endereços que batem com o
// que está sendo digitado (lat/lng opcionais: puxam pra perto de você).
export const GET = route(async (req) => {
  await currentProfileId(req);
  const u = new URL(req.url);
  const q = (u.searchParams.get('q') ?? '').trim().slice(0, 100);
  // Vazio = o app só "acordando" o servidor ao tocar no campo (o 1º pedido
  // depois de um tempo parado é o mais lento).
  if (!q) return NextResponse.json([]);
  if (q.length < 3) throw new BadRequest('digite pelo menos 3 letras');
  const lat = Number(u.searchParams.get('lat'));
  const lng = Number(u.searchParams.get('lng'));
  const perto =
    u.searchParams.has('lat') && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
      ? { lat, lng }
      : undefined;
  return NextResponse.json(await buscarEndereco(q, perto));
});

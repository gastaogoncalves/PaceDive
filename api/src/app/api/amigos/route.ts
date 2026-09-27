import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { friendCodes, friendships } from '@/db/schema';
import { BadRequest, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { amizadeEntre, normalizarCodigo, outroLado, TAMANHO_DO_CODIGO } from '@/lib/amigos';
import { amizadesDe, codigoDe, compartilhoDe, nomesDe } from '@/lib/amigosDb';
import { estaTravado, registrarErro } from '@/lib/tentativas';

// GET /api/amigos — seu código, amigos, pedidos recebidos/enviados e o que
// você compartilha.
export const GET = route(async (req) => {
  const eu = await currentProfileId(req);
  const db = getDb();
  const [codigo, lista, compartilho] = await Promise.all([codigoDe(db, eu), amizadesDe(db, eu), compartilhoDe(db, eu)]);
  const nomes = await nomesDe(db, lista.map((a) => outroLado(a, eu)));
  const pessoa = (a: (typeof lista)[number]) => ({
    amizadeId: a.id,
    perfilId: outroLado(a, eu),
    nome: nomes.get(outroLado(a, eu)) ?? '—',
  });
  return NextResponse.json({
    codigo,
    compartilho,
    amigos: lista.filter((a) => a.status === 'aceita').map(pessoa),
    recebidos: lista.filter((a) => a.status === 'pendente' && a.toId === eu).map(pessoa),
    enviados: lista.filter((a) => a.status === 'pendente' && a.fromId === eu).map(pessoa),
  });
});

// POST /api/amigos — body: { codigo } — pede amizade pelo código do outro.
// Se o outro já tinha te pedido, vira amizade na hora.
export const POST = route(async (req) => {
  const eu = await currentProfileId(req);
  const codigo = normalizarCodigo(str(await readJson(req), 'codigo')!);
  if (codigo.length !== TAMANHO_DO_CODIGO) throw new BadRequest(`o código tem ${TAMANHO_DO_CODIGO} letras/números`);

  // Trava contra quem tenta adivinhar códigos (por perfil).
  const chave = `amigo:${eu}`;
  const trava = await estaTravado(chave);
  if (trava.travado) {
    return NextResponse.json({ error: 'muitas tentativas — espere um pouco' }, { status: 429 });
  }

  const db = getDb();
  const [dono] = await db.select().from(friendCodes).where(eq(friendCodes.code, codigo));
  if (!dono) {
    await registrarErro(chave);
    throw new BadRequest('código não encontrado — confira com seu amigo');
  }
  if (dono.profileId === eu) throw new BadRequest('esse é o seu próprio código');

  const existente = amizadeEntre(await amizadesDe(db, eu), eu, dono.profileId);
  if (existente?.status === 'aceita') throw new BadRequest('vocês já são amigos');
  if (existente && existente.fromId === eu) throw new BadRequest('pedido já enviado — falta ele aceitar');
  if (existente) {
    await db.update(friendships).set({ status: 'aceita' }).where(eq(friendships.id, existente.id));
    return NextResponse.json({ status: 'aceita' });
  }
  await db.insert(friendships).values({ fromId: eu, toId: dono.profileId });
  return NextResponse.json({ status: 'pendente' }, { status: 201 });
});

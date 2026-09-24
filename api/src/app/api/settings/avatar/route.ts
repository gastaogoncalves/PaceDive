import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { settings } from '@/db/schema';
import { BadRequest, readJson, route, str } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';

// A foto de perfil, guardada no servidor.
//
// Antes o que ia pro banco era o CAMINHO do arquivo no aparelho. Funcionava
// até a primeira reinstalação: o desinstalador apaga os arquivos do app, o
// caminho fica no banco apontando pro nada, e a pessoa tem que escolher a foto
// de novo — que foi exatamente o relato.
//
// Rota própria, e não um campo a mais nas settings, porque as settings são
// lidas em toda tela. Uma imagem de algumas dezenas de KB viajando em cada
// leitura seria pior que o problema que veio resolver.

/** Teto do que aceitamos guardar. Acima disso, o app tem que reduzir antes. */
const LIMITE_BASE64 = 1_400_000; // ~1 MB de imagem

export const GET = route(async (req) => {
  const profileId = await currentProfileId(req);
  const [linha] = await getDb()
    .select({ dados: settings.avatarData })
    .from(settings)
    .where(eq(settings.id, profileId));

  // 404 em vez de nulo: "não tem foto" é uma resposta legítima, e o app usa o
  // status pra decidir entre baixar e desenhar as iniciais.
  if (!linha?.dados) return NextResponse.json({ error: 'sem foto' }, { status: 404 });

  return NextResponse.json({ data: linha.dados });
});

export const PUT = route(async (req) => {
  const profileId = await currentProfileId(req);
  const body = await readJson(req);
  const dados = str(body, 'data')!;

  if (dados.length > LIMITE_BASE64) {
    throw new BadRequest('a foto é grande demais — reduza antes de enviar');
  }
  // Só base64: o conteúdo é devolvido pro app montar um `data:` URI, e uma
  // string arbitrária aqui viraria imagem quebrada lá.
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(dados)) {
    throw new BadRequest('a foto precisa estar em base64');
  }

  // Insere OU atualiza.
  //
  // Um update puro aqui respondia "ok" sem gravar nada quando a linha de
  // settings daquele perfil ainda não existia — ela é criada preguiçosamente
  // no primeiro GET /api/settings. Update que não casa com nenhuma linha não é
  // erro em SQL, então a foto sumia em silêncio e o app não tinha como saber.
  await getDb()
    .insert(settings)
    .values({ id: profileId, avatarData: dados, avatarUri: 'servidor' })
    .onConflictDoUpdate({
      target: settings.id,
      set: { avatarData: dados, avatarUri: 'servidor' },
    });

  return NextResponse.json({ ok: true });
});

export const DELETE = route(async (req) => {
  const profileId = await currentProfileId(req);
  await getDb()
    .update(settings)
    .set({ avatarData: null, avatarUri: null })
    .where(eq(settings.id, profileId));
  return new NextResponse(null, { status: 204 });
});

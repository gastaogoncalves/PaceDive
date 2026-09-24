import { Directory, File, Paths } from 'expo-file-system';
import { apiIsConfigured, baixarAvatar, enviarAvatar, removerAvatar } from './api';

// A foto de perfil: guardada no SERVIDOR, usada a partir de um arquivo local.
//
// Ela já morou só no aparelho, como caminho de arquivo salvo no banco. Isso
// funcionava até a primeira reinstalação: o desinstalador apaga os arquivos do
// app, o caminho continuava gravado apontando pro nada, e a foto tinha que ser
// escolhida de novo.
//
// Agora a fonte da verdade é o servidor, e o arquivo local é só cache. Some o
// arquivo (reinstalou, limpou dados, trocou de aparelho), ele volta sozinho na
// primeira vez que alguém pedir a foto.
//
// O cache existe porque a alternativa é carregar a imagem do banco em toda
// tela que mostra o avatar — que são quase todas, pelo cabeçalho.

const PASTA = 'avatar';

function arquivoLocal(): File {
  const pasta = new Directory(Paths.document, PASTA);
  if (!pasta.exists) pasta.create({ intermediates: true });
  return new File(pasta, 'perfil.jpg');
}

/** O que o app deve desenhar: um `file://` local, ou null se não há foto. */
export async function fotoDePerfil(): Promise<string | null> {
  if (!apiIsConfigured) return null;

  try {
    const local = arquivoLocal();
    if (local.exists && (local.size ?? 0) > 0) return local.uri;

    // Não está em cache: busca do servidor e grava.
    const base64 = await baixarAvatar();
    if (!base64) return null;

    local.write(base64, { encoding: 'base64' });
    return local.uri;
  } catch {
    // Cache é conveniência: se o sistema de arquivos recusar, a tela cai nas
    // iniciais em vez de quebrar.
    return null;
  }
}

/**
 * Guarda a foto escolhida: servidor primeiro, cache depois.
 *
 * Nessa ordem de propósito — gravar o cache antes e falhar o envio deixaria a
 * foto aparecendo neste aparelho e em nenhum outro, que é a situação mais
 * confusa possível.
 */
export async function guardarFoto(base64: string): Promise<string | null> {
  await enviarAvatar(base64);
  try {
    const local = arquivoLocal();
    if (local.exists) local.delete();
    local.write(base64, { encoding: 'base64' });
    return local.uri;
  } catch {
    return null;
  }
}

export async function apagarFoto(): Promise<void> {
  await removerAvatar();
  try {
    const local = arquivoLocal();
    if (local.exists) local.delete();
  } catch {
    // arquivo travado não impede a foto de ter saído do servidor
  }
}

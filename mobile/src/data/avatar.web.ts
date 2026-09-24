import { apiIsConfigured, baixarAvatar, enviarAvatar, removerAvatar } from './api';

// A foto de perfil na web.
//
// No APK ela fica em cache num arquivo (`avatar.ts`); o navegador não tem esse
// sistema de arquivos, então o cache é a memória da aba, e a imagem vira um
// endereço `data:` que o <Image> desenha direto. Recarregou a página, busca
// de novo — é uma requisição só.

let emMemoria: string | null = null;

const comoEndereco = (base64: string) => `data:image/jpeg;base64,${base64}`;

/** O que o app deve desenhar: um `data:` da foto, ou null se não há foto. */
export async function fotoDePerfil(): Promise<string | null> {
  if (!apiIsConfigured) return null;
  if (emMemoria) return emMemoria;

  try {
    const base64 = await baixarAvatar();
    emMemoria = base64 ? comoEndereco(base64) : null;
    return emMemoria;
  } catch {
    return null;
  }
}

/** Servidor primeiro, memória depois — pelo mesmo motivo do `avatar.ts`. */
export async function guardarFoto(base64: string): Promise<string | null> {
  await enviarAvatar(base64);
  emMemoria = comoEndereco(base64);
  return emMemoria;
}

export async function apagarFoto(): Promise<void> {
  await removerAvatar();
  emMemoria = null;
}

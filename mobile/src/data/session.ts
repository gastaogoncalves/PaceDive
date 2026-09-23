import * as SecureStore from 'expo-secure-store';
import type { Profile } from './types';

// O token de sessão vive no keystore do sistema (expo-secure-store), não em
// AsyncStorage: AsyncStorage é texto puro no sandbox do app, e qualquer backup
// ou device com root o entrega. Token é credencial, então vai no lugar certo.

const CHAVE_TOKEN = 'rotina.profileToken';
const CHAVE_PERFIL = 'rotina.profile';

let tokenEmMemoria: string | null = null;

/** Lido uma vez no boot e mantido em memória — o api.ts usa em toda request. */
export function tokenAtual(): string | null {
  return tokenEmMemoria;
}

/**
 * Por que a sessão não voltou, quando não voltou.
 *
 * `null` = voltou, ou nunca existiu. A tela de login lê isto pra explicar o
 * motivo em vez de só reaparecer do nada.
 */
let motivoDaPerda: string | null = null;
export function porQuePediuSenha(): string | null {
  return motivoDaPerda;
}
export function esquecerMotivo(): void {
  motivoDaPerda = null;
}

export async function carregarSessao(): Promise<{ token: string; profile: Profile } | null> {
  motivoDaPerda = null;

  // Duas tentativas. O cofre do Android pode estar indisponível por um
  // instante logo depois do boot, e desistir na primeira leitura significa
  // mandar você digitar a senha por causa de um cochilo de 200ms.
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    try {
      const token = await SecureStore.getItemAsync(CHAVE_TOKEN);
      const bruto = await SecureStore.getItemAsync(CHAVE_PERFIL);
      if (!token || !bruto) return null; // não é erro: é a primeira vez
      tokenEmMemoria = token;
      return { token, profile: JSON.parse(bruto) as Profile };
    } catch (e) {
      if (tentativa === 0) {
        await new Promise((r) => setTimeout(r, 250));
        continue;
      }

      // Falhou de novo: esta entrada não abre mais.
      //
      // O modo conhecido de isto acontecer é a chave do keystore ser
      // descartada pelo Android (expo#22312: a exceção não é tratada pelo
      // expo-secure-store, e o relato é que, uma vez que acontece, se repete
      // até limpar os dados do app). Não afirmo que é o seu caso — este app
      // não amarra a chave à biometria, o que seria a causa mais comum.
      //
      // O que importa é a reação: apagar o que não abre mais, pra falha não se
      // repetir em toda abertura, e GUARDAR o motivo. Antes disto, o app
      // simplesmente reaparecia na tela de login sem dizer nada — e era
      // indistinguível de "a digital não funcionou".
      motivoDaPerda =
        'Não consegui abrir a sessão guardada no cofre do aparelho, então precisei pedir sua senha. Entrando uma vez, ela volta a ficar guardada.';
      await limparSessao().catch(() => {});
      return null;
    }
  }

  return null;
}

export async function salvarSessao(token: string, profile: Profile): Promise<void> {
  tokenEmMemoria = token;
  await SecureStore.setItemAsync(CHAVE_TOKEN, token);
  await SecureStore.setItemAsync(CHAVE_PERFIL, JSON.stringify(profile));
}

export async function limparSessao(): Promise<void> {
  tokenEmMemoria = null;
  await SecureStore.deleteItemAsync(CHAVE_TOKEN).catch(() => {});
  await SecureStore.deleteItemAsync(CHAVE_PERFIL).catch(() => {});
}

// Nome do último perfil usado NESTE aparelho.
//
// Fica aqui, e não no servidor, porque é conveniência de quem já usa o celular
// — não informação que a API deva entregar a quem ainda não provou ser
// ninguém. Antes a tela de login buscava a lista de perfis do servidor pra
// preencher esse campo, e isso expunha os nomes a qualquer um com a chave do
// aplicativo.
const CHAVE_ULTIMO = 'rotina.ultimoPerfil';

export async function lembrarUltimoPerfil(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(CHAVE_ULTIMO);
  } catch {
    return null;
  }
}

export async function guardarUltimoPerfil(nome: string): Promise<void> {
  await SecureStore.setItemAsync(CHAVE_ULTIMO, nome).catch(() => {});
}

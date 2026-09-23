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

export async function carregarSessao(): Promise<{ token: string; profile: Profile } | null> {
  try {
    const token = await SecureStore.getItemAsync(CHAVE_TOKEN);
    const bruto = await SecureStore.getItemAsync(CHAVE_PERFIL);
    if (!token || !bruto) return null;
    tokenEmMemoria = token;
    return { token, profile: JSON.parse(bruto) as Profile };
  } catch {
    // keystore indisponível (emulador sem lock screen, por exemplo):
    // trata como "sem sessão" em vez de derrubar o app
    return null;
  }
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

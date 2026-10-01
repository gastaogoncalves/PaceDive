import { AppState, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { API_KEY, API_URL } from './endereco';

// O leitor de notificações do banco (Nubank), que mora no APK
// (mobile/modules/leitor-banco, Kotlin). Com a permissão "Acesso a
// notificações" ligada, cada notificação do Nubank vai direto do celular pra
// API — mesmo com o app fechado — e a API lança o gasto/entrada.
//
// Daqui o app só: diz ao leitor qual é a sessão (entrou/saiu), abre a tela da
// permissão e ouve "virou lançamento" pra mostrar o "+1". No site (iPhone) e
// no APK antigo, sem o leitor, tudo aqui vira "não disponível".

interface ModuloLeitor {
  temPermissao(): boolean;
  abrirPermissao(): void;
  configurar(url: string | null, chave: string | null, token: string | null): void;
  pendentes(): number;
  addListener(evento: 'aoEnviar', f: (e: { status: string }) => void): { remove(): void };
}

const modulo: ModuloLeitor | null =
  Platform.OS === 'android' ? requireOptionalNativeModule<ModuloLeitor>('LeitorBanco') : null;

/** O APK instalado tem o leitor? (o de antes desta versão não tem) */
export const leitorExiste = modulo !== null;

export function leitorTemPermissao(): boolean {
  try {
    return modulo?.temPermissao() ?? false;
  } catch {
    return false;
  }
}

export function abrirPermissaoDoLeitor(): void {
  modulo?.abrirPermissao();
}

/** Quantas notificações estão no celular esperando ir pro servidor. */
export function pendentesDoLeitor(): number {
  try {
    return modulo?.pendentes() ?? 0;
  } catch {
    return 0;
  }
}

/** Entrou (token) ou saiu (null): o leitor passa a enviar, ou para. */
export function sessaoDoLeitor(token: string | null): void {
  try {
    modulo?.configurar(token ? API_URL : null, token ? (API_KEY ?? null) : null, token);
  } catch {
    // Leitor com defeito não pode impedir o login.
  }
}

/**
 * Com o app aberto: chama `f` quando uma notificação chegou no servidor
 * (status "lancada", "nao_lida", "ignorada"…). Ao voltar pro app, reenvia o
 * que ficou na fila (sem internet na hora, por exemplo).
 */
export function ouvirLeitor(token: () => string | null, f: (status: string) => void): () => void {
  if (!modulo) return () => {};
  const sub = modulo.addListener('aoEnviar', (e) => f(e.status));
  const app = AppState.addEventListener('change', (s) => {
    if (s === 'active') sessaoDoLeitor(token());
  });
  return () => {
    sub.remove();
    app.remove();
  };
}

// Quem quer saber que chegou notificação nova no servidor (o Financeiro
// recarrega; a lista de "não consegui ler" se atualiza).
const interessados = new Set<(status: string) => void>();
export function quandoChegarDoBanco(f: (status: string) => void): () => void {
  interessados.add(f);
  return () => {
    interessados.delete(f);
  };
}
export function chegouDoBanco(status: string): void {
  interessados.forEach((f) => f(status));
}

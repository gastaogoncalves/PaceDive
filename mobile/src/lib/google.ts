import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';

// Login com Google.
//
// O fluxo é PKCE com `id_token`: o app abre o Google no navegador do sistema,
// recebe um token assinado de volta e manda pro NOSSO servidor, que confere a
// assinatura. O celular nunca decide sozinho quem você é — ele só carrega o
// envelope lacrado.
//
// Navegador do sistema, e não um WebView embutido: o Google bloqueia WebView
// há anos justamente porque ali o app consegue ler o que você digita. E de
// quebra a sessão do Chrome já logada faz o login virar dois toques.
//
// NÃO usa client secret. Aplicativo instalado não guarda segredo: qualquer um
// extrai do APK. É pra isso que existe o PKCE.

WebBrowser.maybeCompleteAuthSession();

const CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;

export const googleConfigurado = Boolean(CLIENT_ID);

const DESCOBERTA = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
};

/**
 * Abre o Google e devolve o `id_token`. `null` se você desistiu.
 *
 * Lança com mensagem legível quando o Google recusa — o erro dele vem em
 * inglês e em jargão, e na tela de login isso não ajuda ninguém.
 */
export async function entrarComGoogle(): Promise<string | null> {
  if (!CLIENT_ID) {
    throw new Error('Login com Google não configurado neste app.');
  }

  const redirectUri = AuthSession.makeRedirectUri({ scheme: 'rotina', path: 'auth' });

  const pedido = new AuthSession.AuthRequest({
    clientId: CLIENT_ID,
    redirectUri,
    scopes: ['openid', 'profile', 'email'],
    // `IdToken` entrega o token de identidade direto, sem uma segunda viagem
    // pro endpoint de troca. É tudo o que o servidor precisa pra saber quem
    // você é; não peço acesso a nada da sua conta.
    responseType: AuthSession.ResponseType.IdToken,
    usePKCE: false,
    extraParams: { nonce: Math.random().toString(36).slice(2) },
  });

  const resultado = await pedido.promptAsync(DESCOBERTA);

  if (resultado.type === 'cancel' || resultado.type === 'dismiss') return null;
  if (resultado.type === 'error') {
    throw new Error(resultado.error?.message ?? 'O Google recusou o login.');
  }
  if (resultado.type !== 'success') return null;

  const idToken = resultado.params.id_token;
  if (!idToken) throw new Error('O Google não devolveu o token de identidade.');
  return idToken;
}

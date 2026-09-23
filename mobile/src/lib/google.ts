import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { PACOTE_ANDROID } from './pacote';

// Login com Google.
//
// O app abre o Google no navegador do sistema, recebe um token assinado de
// volta e manda pro NOSSO servidor, que confere a assinatura. O celular nunca
// decide sozinho quem você é — ele só carrega o envelope lacrado.
//
// Navegador do sistema, e não WebView embutido: o Google bloqueia WebView há
// anos, justamente porque ali o app consegue ler o que você digita. De quebra,
// a sessão do Chrome já logada faz o login virar dois toques.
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
 * Endereço de retorno.
 *
 * Um client OAuth do tipo **Android** só aceita retorno no esquema do PACOTE
 * do aplicativo — `com.gastaovictor.rotina:/oauthredirect`. Testei os outros
 * formatos contra o Google e todos foram recusados de saída:
 *
 *   https://…                        -> invalid_request (é client de Web)
 *   com.googleusercontent.apps.…     -> invalid_request (é client de iOS)
 *   pacedive://auth                  -> invalid_request (esquema livre não vale)
 *
 * Por isso o retorno segue o pacote e não o `scheme` do app: o pacote é o que
 * o Google tem cadastrado, e ele não muda nem quando o nome muda.
 */
const RETORNO = `${PACOTE_ANDROID}:/oauthredirect`;

/**
 * Abre o Google e devolve o `id_token`. `null` se você desistiu.
 *
 * Fluxo de CÓDIGO com PKCE, não implícito: client de aplicativo instalado não
 * recebe `id_token` direto — o Google recusa. O app pega um código de uso
 * único, troca por token no endpoint oficial (sem segredo, provando posse pelo
 * PKCE) e é esse token que vai pro servidor.
 */
export async function entrarComGoogle(): Promise<string | null> {
  if (!CLIENT_ID) {
    throw new Error('Login com Google não configurado neste app.');
  }

  const pedido = new AuthSession.AuthRequest({
    clientId: CLIENT_ID,
    redirectUri: RETORNO,
    scopes: ['openid', 'profile', 'email'],
    responseType: AuthSession.ResponseType.Code,
    usePKCE: true,
  });

  const resultado = await pedido.promptAsync(DESCOBERTA);

  if (resultado.type === 'cancel' || resultado.type === 'dismiss') return null;
  if (resultado.type === 'error') {
    throw new Error(traduzir(resultado.error?.code, resultado.error?.message));
  }
  if (resultado.type !== 'success') return null;

  const troca = await AuthSession.exchangeCodeAsync(
    {
      clientId: CLIENT_ID,
      code: resultado.params.code,
      redirectUri: RETORNO,
      extraParams: { code_verifier: pedido.codeVerifier ?? '' },
    },
    DESCOBERTA,
  );

  const idToken = troca.idToken;
  if (!idToken) throw new Error('O Google não devolveu o token de identidade.');
  return idToken;
}

/**
 * O erro do Google vem em inglês e em jargão. Na tela de login isso não ajuda
 * ninguém — e os dois erros abaixo têm causa conhecida e conserto conhecido.
 */
function traduzir(codigo?: string, mensagem?: string): string {
  if (codigo === 'redirect_uri_mismatch') {
    return (
      'O Google não reconhece este aplicativo. No console, o cliente Android ' +
      `precisa estar com o pacote ${PACOTE_ANDROID}.`
    );
  }
  if (codigo === 'invalid_client' || codigo === 'deleted_client') {
    return 'O cliente OAuth não existe mais no Google.';
  }
  return mensagem ?? 'O Google recusou o login.';
}

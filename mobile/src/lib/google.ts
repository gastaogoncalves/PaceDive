import {
  GoogleSignin,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';

// Login com Google, pelo caminho nativo do Android.
//
// Em vez de abrir o navegador e voltar por um endereço de retorno, isto usa o
// Credential Manager do próprio sistema: aparece uma folha nativa com as contas
// Google JÁ logadas no aparelho, e um toque resolve.
//
// Foi a segunda tentativa. A primeira usava navegador com esquema de URI
// próprio (`com.gat.pacedive:/oauthredirect`), e o Google recusava com
// "o aplicativo enviou uma requisição inválida" — porque essa opção vem
// DESLIGADA nos clientes Android, e o próprio console avisa que ela "não é
// recomendada". Insistir seria construir sobre algo que o Google desencoraja
// e vem restringindo.
//
// DOIS client IDs, e a confusão entre eles custa tempo:
//
//   - o de tipo ANDROID não aparece em lugar nenhum deste código. Ele autoriza
//     o aplicativo pelo par pacote + impressão SHA-1, e quem confere isso é o
//     sistema, não o app.
//   - o de tipo WEB vai em `webClientId` abaixo. É ele que consta como
//     destinatário (`aud`) do token de identidade, e é ele que o servidor
//     precisa reconhecer ao validar.

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

export const googleConfigurado = Boolean(WEB_CLIENT_ID);

let configurado = false;

function garantirConfiguracao() {
  if (configurado || !WEB_CLIENT_ID) return;
  GoogleSignin.configure({
    webClientId: WEB_CLIENT_ID,
    // Sem `offlineAccess`: ele serve pra o servidor agir em nome do usuário
    // depois, e aqui o servidor só quer saber QUEM é. Pedir mais acesso do que
    // se usa é custo sem contrapartida.
    scopes: ['openid', 'profile', 'email'],
  });
  configurado = true;
}

/**
 * Abre a folha de contas do sistema e devolve o `id_token`. `null` se você
 * fechou sem escolher.
 *
 * O token vai para o servidor, que confere a assinatura com o Google. O
 * celular nunca decide sozinho quem você é — ele só carrega o envelope lacrado.
 */
export async function entrarComGoogle(): Promise<string | null> {
  if (!WEB_CLIENT_ID) {
    throw new Error('Login com Google não configurado neste app.');
  }

  garantirConfiguracao();

  try {
    // Confere se o Google Play Services está presente e atualizado. Sem isso o
    // erro aparece lá na frente, disfarçado de falha genérica de login.
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

    const resposta = await GoogleSignin.signIn();
    if (resposta.type === 'cancelled') return null;

    const idToken = resposta.data?.idToken;
    if (!idToken) {
      throw new Error(
        'O Google não devolveu o token de identidade. Confira se o client ID ' +
          'de tipo Web está configurado.',
      );
    }
    return idToken;
  } catch (e) {
    throw new Error(traduzir(e));
  }
}

/**
 * Volta de um login pelo navegador. Só existe na web (`google.web.ts`): aqui a
 * folha nativa devolve o token na própria chamada, então nunca há volta.
 */
export async function retornoDoGoogle(): Promise<string | null> {
  return null;
}

/** Encerra a sessão do Google no aparelho, sem mexer na sessão do app. */
export async function sairDoGoogle(): Promise<void> {
  if (!WEB_CLIENT_ID) return;
  garantirConfiguracao();
  await GoogleSignin.signOut().catch(() => {});
}

/**
 * Traduz o erro do Google.
 *
 * Os códigos abaixo têm causa conhecida e conserto conhecido; deixá-los chegar
 * à tela em inglês e em jargão não ajuda ninguém que só queria entrar.
 */
function traduzir(e: unknown): string {
  if (isErrorWithCode(e)) {
    switch (e.code) {
      case statusCodes.SIGN_IN_CANCELLED:
        return 'Login cancelado.';
      case statusCodes.IN_PROGRESS:
        return 'Já tem um login em andamento.';
      case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
        return 'Este aparelho não tem o Google Play Services disponível.';
      default:
        // DEVELOPER_ERROR é o mais comum aqui, e quase sempre significa que o
        // par pacote + SHA-1 no console não bate com o APK instalado.
        return (
          `O Google recusou o login (${e.code}). Normalmente é o pacote ou a ` +
          'impressão SHA-1 divergindo do que está cadastrado no console.'
        );
    }
  }
  return e instanceof Error ? e.message : 'Não consegui entrar com o Google.';
}

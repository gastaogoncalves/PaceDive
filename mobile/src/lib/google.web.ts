// Login com Google — versão web.
//
// O APK usa a folha nativa de contas do Android, que não existe no navegador.
// Aqui é o fluxo clássico do OpenID: a página vai até o Google e o Google a
// traz de volta com o `id_token` no fragmento do endereço (`#id_token=...`).
//
// Redirecionamento, e não janela pop-up, por causa do iPhone: o site aberto
// pela tela de início roda em modo "app", e ali o pop-up abre fora, no Safari,
// e o token nunca volta pra quem pediu. Indo e voltando na mesma aba, funciona
// nos dois modos. E não carrega script do Google na página — o que permite à
// política de conteúdo (`next.config.ts`) aceitar só o nosso JavaScript.
//
// O token segue o mesmo caminho do APK: vai pro servidor, que confere a
// assinatura e o destinatário (`aud`) com o Google. Por isso o client ID é o
// mesmo, o de tipo Web — só que agora ele precisa conhecer este endereço:
// no console do Google, em "URIs de redirecionamento autorizados", entra
// `<endereço da API>/app`. Sem isso o Google recusa com redirect_uri_mismatch.

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

export const googleConfigurado = Boolean(WEB_CLIENT_ID);

// `state` amarra a volta à ida: sem ele, outro site poderia mandar você pra
// cá com um token DELE no endereço e te fazer entrar na conta errada. `nonce`
// vai dentro do próprio token assinado, então nem um token copiado de outra
// ida serve. Os dois ficam no sessionStorage, que é desta aba só.
const CHAVE_IDA = 'pacedive.googleIda';

function aleatorio(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Onde o Google deve devolver: a raiz do app, sem fragmento nem busca. Tem de
 * ser EXATAMENTE o que está cadastrado no console do Google.
 */
function enderecoDeVolta(): string {
  const { origin, pathname } = window.location;
  return origin + (pathname.startsWith('/app') ? '/app' : '/');
}

/**
 * Sai pro Google. A página vai embora, então a promessa não resolve —
 * quem conclui o login é `retornoDoGoogle`, quando a página volta.
 */
export async function entrarComGoogle(): Promise<string | null> {
  if (!WEB_CLIENT_ID) {
    throw new Error('Login com Google não configurado neste app.');
  }

  const ida = { state: aleatorio(), nonce: aleatorio() };
  try {
    window.sessionStorage.setItem(CHAVE_IDA, JSON.stringify(ida));
  } catch {
    throw new Error('O navegador bloqueou o armazenamento do site. Entre com a senha.');
  }

  const params = new URLSearchParams({
    client_id: WEB_CLIENT_ID,
    redirect_uri: enderecoDeVolta(),
    response_type: 'id_token',
    scope: 'openid profile email',
    state: ida.state,
    nonce: ida.nonce,
    prompt: 'select_account',
  });
  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
  return new Promise<never>(() => {});
}

/** O `nonce` gravado dentro do token. Só leitura: quem confere a assinatura é o servidor. */
function nonceDoToken(idToken: string): string | null {
  try {
    const meio = idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return (JSON.parse(atob(meio)) as { nonce?: string }).nonce ?? null;
  } catch {
    return null;
  }
}

/**
 * A página acabou de voltar do Google? Devolve o `id_token`, ou `null` se não
 * era uma volta. Lança com a explicação quando era e deu errado.
 *
 * Limpa o fragmento do endereço de qualquer jeito: token em barra de endereço
 * vai parar em histórico e em "compartilhar link".
 */
export async function retornoDoGoogle(): Promise<string | null> {
  const fragmento = window.location.hash.replace(/^#/, '');
  if (!fragmento.includes('id_token=') && !fragmento.includes('error=')) return null;

  const volta = new URLSearchParams(fragmento);
  window.history.replaceState(null, '', window.location.pathname + window.location.search);

  let ida: { state?: string; nonce?: string } = {};
  try {
    ida = JSON.parse(window.sessionStorage.getItem(CHAVE_IDA) ?? '{}');
    window.sessionStorage.removeItem(CHAVE_IDA);
  } catch {
    // sem registro da ida: cai na conferência do state logo abaixo
  }

  const erro = volta.get('error');
  if (erro === 'access_denied') return null; // desistiu na tela do Google
  if (erro) throw new Error(`O Google recusou o login (${erro}).`);

  const idToken = volta.get('id_token');
  if (!idToken || !ida.state || volta.get('state') !== ida.state) {
    throw new Error('Essa volta do Google não foi pedida por esta página. Tente de novo.');
  }
  if (nonceDoToken(idToken) !== ida.nonce) {
    throw new Error('O token do Google não corresponde a este pedido. Tente de novo.');
  }
  return idToken;
}

/** Na web não há sessão do Google guardada pelo app — nada a encerrar. */
export async function sairDoGoogle(): Promise<void> {}

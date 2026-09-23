/**
 * O identificador do aplicativo no Android.
 *
 * Fica numa constante porque é usado em dois lugares que PRECISAM concordar: o
 * `app.json` (que define o pacote de verdade) e o endereço de retorno do login
 * do Google, que para um cliente do tipo Android tem que ser o pacote. Quando
 * eles divergem, o Google recusa o login com `redirect_uri_mismatch` — que foi
 * exatamente o que aconteceu aqui.
 *
 * Diferente do nome de exibição, isto é identidade: uma vez publicado numa
 * loja, o pacote não muda mais. É por isso que ele é `pacedive` e não `rotina`.
 */
export const PACOTE_ANDROID = 'com.gat.pacedive';

import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

// Desbloqueio por digital.
//
// A sessão já ficava guardada no keystore e voltava sozinha no boot — o que
// era cômodo e, ao mesmo tempo, significava que quem pegasse o celular
// destravado abria o app com o seu financeiro inteiro. A digital fecha essa
// porta sem trazer de volta o incômodo de digitar senha toda vez.
//
// A biometria NÃO substitui a senha do perfil: ela destranca a sessão que já
// existe neste aparelho. Quem apaga os dados do app, troca de celular ou sai
// da conta cai de volta na senha, porque não há segredo nenhum derivado da
// digital — o Android não entrega isso, e inventar um seria pior.

const CHAVE_PREFERENCIA = 'rotina.biometriaAtiva';
const CHAVE_JA_PERGUNTEI = 'rotina.biometriaPerguntada';

export interface EstadoBiometria {
  /** O aparelho tem leitor (ou reconhecimento facial). */
  temHardware: boolean;
  /** Existe digital/face cadastrada no sistema. */
  cadastrada: boolean;
  /** O usuário ligou a trava no app. */
  ativa: boolean;
  /**
   * Não foi possível consultar o sistema.
   *
   * Separado dos demais de propósito: antes qualquer falha virava "sem
   * hardware", e a opção simplesmente SUMIA da tela — indistinguível de um
   * aparelho sem leitor. Erro escondido assim vira bug que ninguém reporta,
   * porque ninguém vê.
   */
  indisponivel: boolean;
}

export async function estadoBiometria(): Promise<EstadoBiometria> {
  try {
    const [temHardware, cadastrada, preferencia] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      SecureStore.getItemAsync(CHAVE_PREFERENCIA),
    ]);
    return { temHardware, cadastrada, ativa: preferencia === '1', indisponivel: false };
  } catch {
    return { temHardware: false, cadastrada: false, ativa: false, indisponivel: true };
  }
}

/** Já convidamos alguma vez? Serve pra convidar uma vez só, e não insistir. */
export async function jaPerguntei(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(CHAVE_JA_PERGUNTEI)) === '1';
  } catch {
    return true; // na dúvida, não incomoda
  }
}

export async function marcarQuePerguntei(): Promise<void> {
  await SecureStore.setItemAsync(CHAVE_JA_PERGUNTEI, '1').catch(() => {});
}

export async function definirBiometria(ativa: boolean): Promise<void> {
  if (ativa) await SecureStore.setItemAsync(CHAVE_PREFERENCIA, '1');
  else await SecureStore.deleteItemAsync(CHAVE_PREFERENCIA).catch(() => {});
}

export interface ResultadoDigital {
  ok: boolean;
  /** Por que falhou, em português. `null` quando deu certo ou você cancelou. */
  erro: string | null;
  cancelado: boolean;
}

/**
 * Pede a digital.
 *
 * Três coisas aqui foram aprendidas na marra, e cada uma explica um "coloquei
 * o dedo e não aconteceu nada":
 *
 * 1. NÃO passo `cancelLabel` junto com o desbloqueio por PIN. O BiometricPrompt
 *    do Android recusa as duas coisas ao mesmo tempo — botão negativo e
 *    credencial do aparelho — e a chamada falha antes de mostrar qualquer coisa.
 *
 * 2. `requireConfirmation: false`. O padrão do Android é pedir um toque de
 *    confirmação DEPOIS de ler o dedo; quem não vê esse botão acha que leu e
 *    não funcionou.
 *
 * 3. O erro é DEVOLVIDO, não engolido. Antes eu retornava só `false`, e falha
 *    sem motivo é indistinguível de app quebrado.
 */
export async function pedirDigital(motivo = 'Desbloqueie o PaceDive'): Promise<ResultadoDigital> {
  // PRIMEIRA tentativa: biometria forte + PIN do aparelho como alternativa.
  //
  // O nível 'strong' é obrigatório aqui, e essa é a causa provável do
  // "coloquei o dedo e não aconteceu nada": o BiometricPrompt do Android
  // RECUSA a combinação de biometria fraca com desbloqueio por credencial do
  // aparelho. O padrão da biblioteca é 'weak', então pedir o PIN como
  // alternativa sem declarar 'strong' monta um pedido inválido — e ele falha
  // antes de desenhar qualquer coisa.
  const comPin = await tentar({
    promptMessage: motivo,
    disableDeviceFallback: false,
    requireConfirmation: false,
    biometricsSecurityLevel: 'strong',
  });
  if (comPin.ok || comPin.cancelado) return comPin;

  // SEGUNDA tentativa: só biometria, sem PIN.
  //
  // Aparelho cujo leitor é Classe 2 (vários reconhecimentos faciais) não
  // atende 'strong', e aí a primeira tentativa falha por indisponibilidade.
  // Sem o PIN na jogada, 'weak' volta a ser combinação válida.
  const soBiometria = await tentar({
    promptMessage: motivo,
    cancelLabel: 'Usar senha',
    disableDeviceFallback: true,
    requireConfirmation: false,
  });

  // Se as duas falharam, devolvo o erro da SEGUNDA: a primeira costuma falhar
  // por configuração, e o motivo real aparece na que de fato chegou ao leitor.
  return soBiometria;
}

async function tentar(
  opcoes: LocalAuthentication.LocalAuthenticationOptions,
): Promise<ResultadoDigital> {
  try {
    const r = await LocalAuthentication.authenticateAsync(opcoes);
    if (r.success) return { ok: true, erro: null, cancelado: false };

    const cancelado =
      r.error === 'user_cancel' || r.error === 'system_cancel' || r.error === 'app_cancel';
    return { ok: false, cancelado, erro: cancelado ? null : explicar(r.error) };
  } catch (e) {
    return {
      ok: false,
      cancelado: false,
      erro: e instanceof Error ? e.message : 'Não consegui abrir o leitor.',
    };
  }
}

/** Os códigos que a biblioteca devolve, em português. */
function explicar(codigo: string): string {
  switch (codigo) {
    case 'not_enrolled':
      return 'Não há digital cadastrada neste aparelho. Cadastre nos ajustes do Android.';
    case 'not_available':
      return 'Este aparelho não tem leitor de digital disponível.';
    case 'lockout':
    case 'lockout_permanent':
      return 'Muitas tentativas. Desbloqueie o celular pelo PIN e tente de novo.';
    case 'authentication_failed':
      return 'A digital não foi reconhecida.';
    case 'passcode_not_set':
      return 'Configure um PIN ou senha de bloqueio no Android primeiro.';
    default:
      return `O leitor recusou (${codigo}).`;
  }
}

/** Nome do que o aparelho oferece, pra tela falar "digital" ou "rosto". */
export async function comoSeChama(): Promise<string> {
  try {
    const tipos = await LocalAuthentication.supportedAuthenticationTypesAsync();
    if (tipos.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return 'rosto';
    if (tipos.includes(LocalAuthentication.AuthenticationType.IRIS)) return 'íris';
    return 'digital';
  } catch {
    return 'digital';
  }
}

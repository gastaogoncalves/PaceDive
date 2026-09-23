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

/**
 * Pede a digital. `true` se autenticou.
 *
 * `disableDeviceFallback: false` deixa cair no PIN/padrão do aparelho quando a
 * digital falha — sem isso, dedo molhado ou leitor sujo tranca você pra fora
 * de um app que é só seu.
 */
export async function pedirDigital(motivo = 'Desbloqueie o PaceDive'): Promise<boolean> {
  try {
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: motivo,
      cancelLabel: 'Usar senha',
      disableDeviceFallback: false,
    });
    return r.success;
  } catch {
    return false;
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

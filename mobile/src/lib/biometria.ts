import { AppState } from 'react-native';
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
  /** O que está cadastrado: nada, só PIN, biometria fraca ou forte. */
  nivel: LocalAuthentication.SecurityLevel;
}

export async function estadoBiometria(): Promise<EstadoBiometria> {
  try {
    const [temHardware, cadastrada, nivel, preferencia] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.getEnrolledLevelAsync(),
      SecureStore.getItemAsync(CHAVE_PREFERENCIA),
    ]);
    return { temHardware, cadastrada, nivel, ativa: preferencia === '1', indisponivel: false };
  } catch {
    return {
      temHardware: false,
      cadastrada: false,
      nivel: LocalAuthentication.SecurityLevel.NONE,
      ativa: false,
      indisponivel: true,
    };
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
  /** Por que falhou, em português. `null` quando deu certo. */
  erro: string | null;
  /** Você fechou o pedido. Não é erro, e não vira mensagem vermelha. */
  cancelado: boolean;
  /** Código cru do sistema — aparece na tela de diagnóstico. */
  codigo?: string;
}

/**
 * Monta o pedido com o que ESTE aparelho realmente tem cadastrado.
 *
 * Esta função existe por causa de uma regra do Android que eu tentei adivinhar
 * duas vezes e errei nas duas: `BIOMETRIC_WEAK | DEVICE_CREDENTIAL` é uma
 * combinação PROIBIDA — o `PromptInfo` recusa na construção, antes de desenhar
 * qualquer coisa. E é exatamente a combinação que sai dos padrões do pacote
 * (`biometricsSecurityLevel: 'weak'` e `disableDeviceFallback: false`).
 *
 * Forçar `'strong'` conserta o aparelho com leitor Classe 3 e quebra o de
 * Classe 2, que passa a nem ser oferecido. Não há valor fixo certo: o certo é
 * PERGUNTAR o nível cadastrado e pedir o que combina com ele.
 *
 *   forte (3)  -> 'strong' + PIN como alternativa (combinação válida)
 *   fraca (2)  -> 'weak' SOZINHA, sem PIN (a combinação proibida)
 *   só PIN (1) -> pede 'strong'; sem biometria o próprio pacote cai no PIN
 */
function opcoesPara(
  nivel: LocalAuthentication.SecurityLevel,
  motivo: string,
): LocalAuthentication.LocalAuthenticationOptions {
  const comum = {
    promptMessage: motivo,
    // O padrão do Android é pedir um toque de confirmação DEPOIS de ler o
    // dedo; quem não vê esse botão acha que leu e não funcionou.
    requireConfirmation: false,
  };

  if (nivel === LocalAuthentication.SecurityLevel.BIOMETRIC_WEAK) {
    return { ...comum, biometricsSecurityLevel: 'weak', disableDeviceFallback: true, cancelLabel: 'Usar senha' };
  }

  return { ...comum, biometricsSecurityLevel: 'strong', disableDeviceFallback: false };
}

// Uma chamada por vez. O módulo nativo responde `app_cancel` NA HORA a quem
// pedir enquanto outro pedido está de pé ("won't show a replacement prompt
// while the previous fragment is still detaching") — e como duas telas podem
// pedir o dedo no mesmo instante, isso virava falha sem motivo aparente.
let emAndamento: Promise<ResultadoDigital> | null = null;

/** Espera o app estar em primeiro plano: prompt pedido antes disso é cancelado pelo sistema. */
async function esperarPrimeiroPlano(): Promise<void> {
  if (AppState.currentState === 'active') return;
  await new Promise<void>((resolve) => {
    const assinatura = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') {
        assinatura.remove();
        resolve();
      }
    });
    // Não fica esperando pra sempre: se o estado nunca chegar em 'active',
    // tenta de qualquer jeito em vez de travar a tela de desbloqueio.
    setTimeout(() => {
      assinatura.remove();
      resolve();
    }, 1500);
  });
}

/**
 * Pede a digital.
 *
 * O detalhe mais traiçoeiro está no pacote: ele traduz `ERROR_CANCELED` — o
 * cancelamento feito pelo SISTEMA — para o mesmo `user_cancel` de quando você
 * fecha o pedido. São coisas opostas: uma é sua decisão, a outra é o Android
 * derrubando um prompt que foi pedido cedo demais (activity ainda não em
 * foco), e a tela tratava as duas como "desistiu" — sem mensagem, sem
 * segunda chance. Era o "coloco o dedo e não acontece nada".
 *
 * Como não há como distinguir pelo código, distingo pelo TEMPO: cancelamento
 * que chega em menos de meio segundo não teve tempo de ser seu, então é do
 * sistema e vale uma segunda tentativa.
 */
export function pedirDigital(motivo = 'Desbloqueie o PaceDive'): Promise<ResultadoDigital> {
  if (emAndamento) return emAndamento;
  emAndamento = executar(motivo).finally(() => {
    emAndamento = null;
  });
  return emAndamento;
}

async function executar(motivo: string): Promise<ResultadoDigital> {
  const estado = await estadoBiometria();

  if (estado.indisponivel) {
    return { ok: false, cancelado: false, erro: 'Não consegui falar com o leitor do aparelho.' };
  }
  if (!estado.temHardware) {
    return { ok: false, cancelado: false, erro: 'Este aparelho não tem leitor de digital.' };
  }
  if (estado.nivel === LocalAuthentication.SecurityLevel.NONE) {
    return {
      ok: false,
      cancelado: false,
      erro: 'Configure um PIN e uma digital nos ajustes do Android para usar isto.',
    };
  }

  await esperarPrimeiroPlano();

  const primeira = await tentar(opcoesPara(estado.nivel, motivo));
  if (primeira.ok) return primeira;

  // Cancelamento instantâneo = o sistema derrubou. Tenta de novo, uma vez.
  if (primeira.cancelado && primeira.instantaneo) {
    await new Promise((r) => setTimeout(r, 350));
    const segunda = await tentar(opcoesPara(estado.nivel, motivo));
    if (segunda.ok || !segunda.cancelado) return segunda;
    return {
      ...segunda,
      // Duas quedas instantâneas seguidas não são mais "você cancelou": é algo
      // errado, e precisa aparecer escrito na tela.
      cancelado: !segunda.instantaneo,
      erro: segunda.instantaneo
        ? 'O sistema fechou o pedido da digital antes de você responder. Toque para tentar de novo.'
        : segunda.erro,
    };
  }

  if (primeira.cancelado) return primeira;

  // Biometria forte recusada pelo aparelho: tenta a fraca, que é o que sobra
  // em vários reconhecimentos faciais (Classe 2).
  if (
    primeira.codigo === 'not_available' &&
    estado.nivel !== LocalAuthentication.SecurityLevel.BIOMETRIC_WEAK
  ) {
    const fraca = await tentar(
      opcoesPara(LocalAuthentication.SecurityLevel.BIOMETRIC_WEAK, motivo),
    );
    if (fraca.ok || !fraca.cancelado) return fraca;
  }

  return primeira;
}

interface Tentativa extends ResultadoDigital {
  /** Respondeu rápido demais pra ter sido gente. */
  instantaneo: boolean;
}

async function tentar(
  opcoes: LocalAuthentication.LocalAuthenticationOptions,
): Promise<Tentativa> {
  const comecou = Date.now();
  const rapido = () => Date.now() - comecou < 500;

  try {
    const r = await LocalAuthentication.authenticateAsync(opcoes);
    if (r.success) return { ok: true, erro: null, cancelado: false, instantaneo: false };

    const codigo = r.error ?? 'desconhecido';
    const cancelado = codigo === 'user_cancel' || codigo === 'system_cancel' || codigo === 'app_cancel';
    return {
      ok: false,
      cancelado,
      codigo,
      erro: cancelado ? null : explicar(codigo),
      instantaneo: rapido(),
    };
  } catch (e) {
    // Combinação de autenticadores inválida cai aqui (o módulo nativo não
    // trata `IllegalArgumentException`), e era assim que a trava falhava calada.
    return {
      ok: false,
      cancelado: false,
      codigo: 'excecao',
      erro: e instanceof Error ? e.message : 'Não consegui abrir o leitor.',
      instantaneo: rapido(),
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

/**
 * Relatório do que o aparelho diz sobre si.
 *
 * Existe porque três tentativas de consertar a digital foram feitas às cegas,
 * adivinhando o que o aparelho suportava. Uma linha de texto na tela de perfil
 * resolve isso: dá pra ler o nível cadastrado e o código cru do erro em vez de
 * supor.
 */
export async function diagnostico(): Promise<string> {
  const e = await estadoBiometria();
  const nomes: Record<number, string> = {
    [LocalAuthentication.SecurityLevel.NONE]: 'nada cadastrado',
    [LocalAuthentication.SecurityLevel.SECRET]: 'só PIN/padrão',
    [LocalAuthentication.SecurityLevel.BIOMETRIC_WEAK]: 'biometria fraca (Classe 2)',
    [LocalAuthentication.SecurityLevel.BIOMETRIC_STRONG]: 'biometria forte (Classe 3)',
  };

  const tipos = await LocalAuthentication.supportedAuthenticationTypesAsync().catch(() => []);
  const comoChama: Record<number, string> = {
    [LocalAuthentication.AuthenticationType.FINGERPRINT]: 'digital',
    [LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION]: 'rosto',
    [LocalAuthentication.AuthenticationType.IRIS]: 'íris',
  };

  return [
    `leitor: ${e.temHardware ? 'sim' : 'não'}`,
    `cadastrada: ${e.cadastrada ? 'sim' : 'não'}`,
    `nível: ${nomes[e.nivel] ?? e.nivel}`,
    `tipos: ${tipos.map((t) => comoChama[t] ?? t).join(', ') || 'nenhum'}`,
    `trava do app: ${e.ativa ? 'ligada' : 'desligada'}`,
  ].join('\n');
}

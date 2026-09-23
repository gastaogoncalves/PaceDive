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
 * Duas regras do Android estão codificadas aqui, e eu errei as duas antes:
 *
 * 1. `BIOMETRIC_WEAK | DEVICE_CREDENTIAL` é combinação PROIBIDA — o
 *    `PromptInfo` recusa na construção, antes de desenhar qualquer coisa. E é
 *    exatamente a que sai dos padrões do pacote. Forçar `'strong'` conserta
 *    leitor Classe 3 e quebra Classe 2. Não existe valor fixo certo: o certo é
 *    perguntar o nível cadastrado.
 *
 * 2. O PIN do aparelho fica FORA (`disableDeviceFallback: true`), sempre. Esse
 *    caminho sai do `BiometricPrompt` e vai pra uma Activity separada, cujo
 *    resultado o pacote confessa não conseguir entregar de volta em todos os
 *    casos ("react-native doesn't pass this value to the underlying fragment -
 *    we won't resolve the promise"). É uma das formas documentadas de a
 *    promise pendurar pra sempre. E não perdemos nada: o app tem a própria
 *    senha como saída, ali no botão embaixo.
 */
function opcoesPara(
  nivel: LocalAuthentication.SecurityLevel,
  motivo: string,
): LocalAuthentication.LocalAuthenticationOptions {
  return {
    promptMessage: motivo,
    cancelLabel: 'Usar senha',
    disableDeviceFallback: true,
    // O padrão do Android é pedir um toque de confirmação DEPOIS de ler o
    // dedo. Além de fazer quem não vê o botão achar que não funcionou, é o
    // passo exato em que a promise pendura em aparelhos Samsung (expo#16705).
    requireConfirmation: false,
    biometricsSecurityLevel:
      nivel === LocalAuthentication.SecurityLevel.BIOMETRIC_STRONG ? 'strong' : 'weak',
  };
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
 *
 * A outra metade do problema está em `tentar`: a promise do pacote pode nunca
 * resolver, e isso envenena todas as chamadas seguintes.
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

/** Depois disso, o pedido é considerado pendurado. */
const LIMITE_MS = 40_000;

/**
 * Uma tentativa, à prova das duas formas conhecidas de isto travar.
 *
 * O bug de fundo (expo#16705, aberto e sem correção): em alguns aparelhos a
 * promise do `authenticateAsync` NUNCA resolve. E o módulo nativo só limpa a
 * flag `isAuthenticating` quando a promise se resolve — então, a partir de um
 * pendurado, TODA chamada seguinte devolve `app_cancel` na hora, sem nem abrir
 * o leitor, pelo resto da vida do processo. Era exatamente o relato: coloco o
 * dedo, não acontece nada; toco no botão de novo, também nada.
 *
 * Daí as duas defesas:
 *
 * - `cancelAuthenticate()` ANTES de cada tentativa. É a única função do módulo
 *   que zera `isAuthenticating` sem depender da promise — sem ela, um
 *   pendurado tranca a digital até o app ser fechado e reaberto.
 * - corrida com um relógio. Se o leitor não responder, a tela volta a ser
 *   utilizável em vez de girar pra sempre.
 */
async function tentar(
  opcoes: LocalAuthentication.LocalAuthenticationOptions,
): Promise<Tentativa> {
  await limparPendurado();

  const comecou = Date.now();
  const rapido = () => Date.now() - comecou < 500;

  try {
    const r = await Promise.race([
      LocalAuthentication.authenticateAsync(opcoes),
      new Promise<'estourou'>((resolve) => setTimeout(() => resolve('estourou'), LIMITE_MS)),
    ]);

    if (r === 'estourou') {
      // Deixa o módulo nativo num estado usável antes de devolver o erro,
      // senão a PRÓXIMA tentativa é que pagaria por esta.
      await limparPendurado();
      return {
        ok: false,
        cancelado: false,
        codigo: 'sem_resposta',
        erro: 'O leitor não respondeu. Toque para tentar de novo ou entre com a senha.',
        instantaneo: false,
      };
    }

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

/**
 * Desfaz um pedido pendurado e espera o fragmento sair de cena.
 *
 * A pausa não é frescura: o `BiometricPrompt` do AndroidX não desenha um
 * prompt novo enquanto o anterior está se desmontando, e sem ela a tentativa
 * seguinte nasce morta.
 */
async function limparPendurado(): Promise<void> {
  await LocalAuthentication.cancelAuthenticate().catch(() => {});
  await new Promise((r) => setTimeout(r, 200));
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

import { requireOptionalNativeModule } from 'expo';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { apagar, chave, gravar, ler } from './cofre';
import { dialogo } from '../components/Dialogo';
import { chegouComCerteza, lerPosicao, type EventoDeLugar, type Posicao, type Vigia } from '../lib/lugares';
import { juntarPonto, simplificar, type PontoNoTempo } from '../lib/trajeto';

// A localização do celular pro Contador: saber onde você está (pra salvar um
// lugar) e VIGIAR a chegada durante uma medição — inclusive com o app
// fechado, por uma tarefa em segundo plano com aviso fixo na barra do Android
// ("PaceDive medindo o trajeto"). O que o GPS vê (ponto marcado, chegada)
// fica guardado com a HORA em que aconteceu; quando o app abre, o Contador
// aplica (lib/contador.ts, `aplicarEventos`).
//
// As peças são nativas (expo-location, expo-task-manager): só existem no APK
// novo. O módulo JS delas exige a peça ao ser importado, então aqui só se
// carrega depois de conferir — no APK antigo tudo vira "indisponível".

const TAREFA = 'pacedive-vigia-de-chegada';
// A cerca do próprio Android em volta do destino: um 2º jeito de ver a
// chegada, que funciona mesmo parado e com o app dormindo (dono, 06/10).
const CERCA = 'pacedive-cerca-de-chegada';
const CHAVE_VIGIA = chave('vigia');
const CHAVE_EVENTOS = chave('vigiaEventos');
const CHAVE_QUASE = chave('vigiaQuase');
// Marcado ANTES de ligar o GPS de segundo plano e apagado depois. Se o app
// abrir com ele marcado, o último início derrubou o app (dono, 09/10: "inicio
// a rota, ele sai do aplicativo e depois não consigo mais abrir").
const CHAVE_LIGANDO = chave('gpsLigando');
const CHAVE_SUSPENSO = chave('gpsSuspenso');

const temLocalizacao = !!requireOptionalNativeModule('ExpoLocation');
const temTarefas = !!requireOptionalNativeModule('ExpoTaskManager');

type ModLocation = typeof import('expo-location');
type ModTarefas = typeof import('expo-task-manager');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const L = (): ModLocation => require('expo-location');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const T = (): ModTarefas => require('expo-task-manager');

/** O aparelho tem GPS disponível pro app (APK novo)? */
export const localizacaoExiste = temLocalizacao;

// O serviço de segundo plano do expo-location (o aviso fixo "PaceDive medindo
// o trajeto") tinha um defeito no Android: depois de qualquer queda, o
// sistema o recriava sem o aviso e derrubava o app de novo a cada abertura.
// O conserto (patches/expo-location+…) só existe a partir do APK 2.63.0;
// antes dele esse serviço NÃO é usado — a chegada com o app fechado fica com
// a cerca do Android (não usa serviço) e o caminho é gravado com o app aberto.
const APK_COM_CONSERTO = '2.63.0';
function versaoDoApk(): string | null {
  const m = requireOptionalNativeModule<{ nativeApplicationVersion?: string | null }>('ExpoApplication');
  return m?.nativeApplicationVersion ?? null;
}
function maiorOuIgual(a: string, b: string): boolean {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0);
  }
  return true;
}
const servicoSeguro = (() => {
  const v = versaoDoApk();
  return !!v && maiorOuIgual(v, APK_COM_CONSERTO);
})();

/** Nada nativo do GPS pode travar a tela: desiste depois de `ms`. */
function comPrazo<T>(p: Promise<T>, ms: number, seFalhar: T): Promise<T> {
  return Promise.race([p.catch(() => seFalhar), new Promise<T>((ok) => setTimeout(() => ok(seFalhar), ms))]);
}

// ------------------------------------------------------------ caminho gravado
//
// O caminho vai num ARQUIVO (não no cofre, que é pra textos pequenos): uma
// hora de trajeto são alguns milhares de pontos.

const arquivoDoTrajeto = () => new File(Paths.document, 'trajeto.json');

export async function lerTrajeto(): Promise<PontoNoTempo[]> {
  try {
    const f = arquivoDoTrajeto();
    return f.exists ? (JSON.parse(await f.text()) as PontoNoTempo[]) : [];
  } catch {
    return [];
  }
}

export async function limparTrajeto(): Promise<void> {
  try {
    const f = arquivoDoTrajeto();
    if (f.exists) f.delete();
  } catch {
    // nada a apagar
  }
}

async function gravarTrajeto(posicoes: Posicao[]): Promise<void> {
  try {
    let lista = await lerTrajeto();
    const antes = lista.length;
    for (const p of posicoes) lista = juntarPonto(lista, p);
    if (lista.length === antes) return;
    // Esquecido rodando por dias: enxuga em vez de crescer sem fim.
    if (lista.length > 20_000) {
      const fica = new Set(simplificar(lista.map((p) => [p.lat, p.lng]), 5).map(([la, ln]) => `${la},${ln}`));
      lista = lista.filter((p) => fica.has(`${p.lat},${p.lng}`));
    }
    arquivoDoTrajeto().write(JSON.stringify(lista));
  } catch {
    // sem disco: fica sem o caminho, a medição continua
  }
}

// ------------------------------------------------------------ eventos guardados

const ouvintes = new Set<() => void>();
/** Chama `f` quando o GPS registra algo (com o app aberto). */
export function quandoOGpsVir(f: () => void): () => void {
  ouvintes.add(f);
  return () => {
    ouvintes.delete(f);
  };
}

export async function lerEventos(): Promise<EventoDeLugar[]> {
  try {
    return JSON.parse((await ler(CHAVE_EVENTOS)) ?? '[]') as EventoDeLugar[];
  } catch {
    return [];
  }
}

export async function limparEventos(): Promise<void> {
  await apagar(CHAVE_EVENTOS).catch(() => {});
  await apagar(CHAVE_QUASE).catch(() => {});
}

async function registrar(posicoes: Posicao[]): Promise<boolean> {
  const bruto = await ler(CHAVE_VIGIA).catch(() => null);
  if (!bruto) return true; // nada pra vigiar: pode parar
  const vigia = JSON.parse(bruto) as Vigia;
  await gravarTrajeto(posicoes);
  const eventos = await lerEventos();
  let chegou = eventos.some((e) => e.tipo === 'chegada');
  // A chegada só vale com DUAS leituras seguidas dentro do destino (dono,
  // 04/10: "parou antes do que deveria"): uma leitura solta, com o GPS
  // pulando, não encerra a medição. O tempo é o da PRIMEIRA leitura dentro.
  let quase = Number((await ler(CHAVE_QUASE).catch(() => null)) ?? 0) || null;
  for (const p of posicoes) {
    if (chegou) break;
    const vistos = eventos.filter((e) => e.tipo === 'ponto').map((e) => e.nome.trim().toLowerCase());
    const lidos = lerPosicao(vigia, p, vistos);
    for (const e of lidos) {
      if (e.tipo === 'ponto') eventos.push(e);
    }
    const dentro = lidos.find((e) => e.tipo === 'chegada');
    if (!dentro) {
      quase = null;
    } else if (vigia.destino && chegouComCerteza(p, vigia.destino)) {
      // Bem no meio do destino e com GPS bom: não precisa da 2ª leitura.
      eventos.push({ ...dentro, em: quase ?? dentro.em });
      chegou = true;
    } else if (quase === null) {
      quase = dentro.em;
    } else {
      eventos.push({ ...dentro, em: quase });
      chegou = true;
    }
  }
  await gravar(CHAVE_QUASE, quase ? String(quase) : '').catch(() => {});
  await gravar(CHAVE_EVENTOS, JSON.stringify(eventos)).catch(() => {});
  ouvintes.forEach((f) => f());
  return chegou;
}

/** A cerca do Android viu você entrar no destino. */
async function registrarCerca(): Promise<boolean> {
  const bruto = await ler(CHAVE_VIGIA).catch(() => null);
  if (!bruto) return true;
  const vigia = JSON.parse(bruto) as Vigia;
  if (!vigia.destino) return false;
  // Ao ligar, a cerca avisa "já está dentro" se você já estiver lá: no
  // primeiro minuto isso não é chegada.
  if (Date.now() - (vigia.desde ?? 0) < 60_000) return false;
  const eventos = await lerEventos();
  if (eventos.some((e) => e.tipo === 'chegada')) return true;
  // A hora: a da 1ª leitura do GPS já dentro, se houve; senão, agora.
  const quase = Number((await ler(CHAVE_QUASE).catch(() => null)) ?? 0) || null;
  eventos.push({ tipo: 'chegada', nome: vigia.destino.nome, em: quase ?? Date.now() });
  await gravar(CHAVE_EVENTOS, JSON.stringify(eventos)).catch(() => {});
  ouvintes.forEach((f) => f());
  return true;
}

async function pararRastreio(): Promise<void> {
  if (!temLocalizacao || !temTarefas) return;
  const loc = L();
  if (await loc.hasStartedLocationUpdatesAsync(TAREFA).catch(() => false)) {
    await loc.stopLocationUpdatesAsync(TAREFA).catch(() => {});
  }
  if (await loc.hasStartedGeofencingAsync(CERCA).catch(() => false)) {
    await loc.stopGeofencingAsync(CERCA).catch(() => {});
  }
}

const paraPosicao = (l: { coords: { latitude: number; longitude: number; accuracy: number | null }; timestamp: number }): Posicao => ({
  lat: l.coords.latitude,
  lng: l.coords.longitude,
  precisao: l.coords.accuracy,
  em: l.timestamp,
});

/**
 * Registra a tarefa de segundo plano. Precisa rodar no início do app (antes
 * da primeira tela): quando o Android acorda o app só pra entregar posições,
 * é ela que responde.
 */
export function definirTarefaDeChegada(): void {
  if (!temLocalizacao || !temTarefas) return;
  try {
    T().defineTask(TAREFA, async ({ data, error }) => {
      if (error || !data) return;
      const { locations } = data as { locations: Parameters<typeof paraPosicao>[0][] };
      const chegou = await registrar(locations.map(paraPosicao));
      if (chegou) await pararRastreio();
    });
    T().defineTask(CERCA, async ({ data, error }) => {
      if (error || !data) return;
      const { eventType } = data as { eventType: number };
      if (eventType !== L().GeofencingEventType.Enter) return;
      if (await registrarCerca()) await pararRastreio();
    });
  } catch {
    // sem a peça, sem vigia — o Contador continua manual
  }
}

// ------------------------------------------------------------ uso pela tela

export type Permissao = 'ok' | 'so-com-app-aberto' | 'negada' | 'indisponivel';

/** Pede a localização; com `segundoPlano`, também o "Permitir o tempo todo". */
export async function pedirPermissao(segundoPlano: boolean): Promise<Permissao> {
  if (!temLocalizacao) return 'indisponivel';
  const loc = L();
  const frente = await loc.requestForegroundPermissionsAsync();
  if (frente.status !== 'granted') return 'negada';
  if (!segundoPlano || !temTarefas) return 'so-com-app-aberto';
  const jaTem = await loc.getBackgroundPermissionsAsync().catch(() => ({ status: 'denied' }));
  if (jaTem.status === 'granted') return 'ok';
  // A Play Store exige dizer, ANTES do pedido do Android, o que o app faz com
  // a localização em segundo plano (e só pedir se a pessoa concordar).
  const escolha = await dialogo.perguntar(
    'Localização com o app fechado',
    'O PaceDive usa sua localização, mesmo com o app fechado ou sem uso, só enquanto uma medição do Contador está rodando: pra perceber que você chegou ao destino e gravar o caminho. Nada é usado pra propaganda nem compartilhado.\n\nNa próxima tela, escolha "Permitir o tempo todo".',
    [{ texto: 'Agora não', estilo: 'cancelar' }, { texto: 'Continuar' }],
    'location-outline',
  );
  if (escolha !== 1) return 'so-com-app-aberto';
  const fundo = await loc.requestBackgroundPermissionsAsync().catch(() => ({ status: 'denied' }));
  return fundo.status === 'granted' ? 'ok' : 'so-com-app-aberto';
}

/** Onde você está agora (pra salvar um lugar). */
export async function ondeEstou(): Promise<Posicao | null> {
  if (!temLocalizacao) return null;
  const p = await pedirPermissao(false);
  if (p === 'negada' || p === 'indisponivel') return null;
  const l = await L().getCurrentPositionAsync({ accuracy: L().Accuracy.High });
  return paraPosicao(l);
}

let seguindo: { remove: () => void } | null = null;

/**
 * Começa a vigiar a chegada. A ordem importa (dono, 09/10: o app caía ao
 * iniciar a rota e não abria mais): o cronômetro já está salvo antes daqui;
 * primeiro liga o que é seguro (a leitura com o app aberto), e só depois o
 * que pode tirar você do app (o pedido de "o tempo todo") ou depende do
 * Android (a cerca e o serviço de segundo plano).
 */
export async function comecarVigia(v: Vigia): Promise<Permissao> {
  if (!temLocalizacao) return 'indisponivel';
  await gravar(CHAVE_VIGIA, JSON.stringify({ ...v, desde: Date.now() }));
  await limparEventos();
  await limparTrajeto();
  const loc = L();

  // 1. Com o app aberto: pede a localização (diálogo do Android, sem sair do
  //    app) e já começa a ler.
  const frente = await comPrazo(loc.requestForegroundPermissionsAsync(), 60_000, { status: 'denied' } as Awaited<ReturnType<ModLocation['requestForegroundPermissionsAsync']>>);
  if (frente.status !== 'granted') return 'negada';
  seguindo?.remove();
  seguindo = null;
  try {
    seguindo = await comPrazo(
      loc.watchPositionAsync({ accuracy: loc.Accuracy.High, distanceInterval: 0, timeInterval: 8000 }, (l) => {
        registrar([paraPosicao(l)]).then((chegou) => {
          if (chegou) {
            seguindo?.remove();
            seguindo = null;
          }
        });
      }),
      10_000,
      null,
    );
  } catch {
    seguindo = null;
  }

  // 2. Com o app fechado: precisa do "o tempo todo".
  if (!temTarefas) return 'so-com-app-aberto';
  const suspenso = !!(await ler(CHAVE_SUSPENSO).catch(() => null));
  const permissao = await pedirPermissao(true).catch(() => 'so-com-app-aberto' as const);
  if (permissao !== 'ok') return 'so-com-app-aberto';

  if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
    await comPrazo(PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS'), 30_000, null);
  }

  await gravar(CHAVE_LIGANDO, String(Date.now())).catch(() => {});
  try {
    // A cerca do Android: vê a chegada mesmo com o app dormindo, sem serviço.
    if (v.destino) {
      await comPrazo(
        loc.startGeofencingAsync(CERCA, [
          {
            identifier: 'destino',
            latitude: v.destino.lat,
            longitude: v.destino.lng,
            radius: Math.max(v.destino.raio, 100),
            notifyOnEnter: true,
            notifyOnExit: false,
          },
        ]),
        10_000,
        undefined,
      );
    }
    // O serviço com o aviso fixo: só no APK consertado, só com o app na
    // frente (o Android proíbe ligar esse serviço com o app no fundo — por
    // exemplo, ainda na tela de Ajustes do pedido de permissão) e nunca
    // depois de uma queda.
    if (servicoSeguro && !suspenso && AppState.currentState === 'active') {
      await comPrazo(
        loc.startLocationUpdatesAsync(TAREFA, {
          accuracy: loc.Accuracy.High,
          distanceInterval: 0,
          timeInterval: 8000,
          pausesUpdatesAutomatically: false,
          foregroundService: {
            notificationTitle: 'PaceDive medindo o trajeto',
            notificationBody: v.destino
              ? `Paro sozinho quando você chegar em ${v.destino.nome}.`
              : 'Gravando o caminho pro mapa da rota.',
            killServiceOnDestroy: false,
          },
        }),
        10_000,
        undefined,
      );
    }
  } finally {
    await apagar(CHAVE_LIGANDO).catch(() => {});
  }
  return 'ok';
}

/**
 * Chamado logo ao abrir o app (index.ts), antes de qualquer tela. Se o último
 * início do GPS derrubou o app, ou se o APK ainda é o do serviço com defeito,
 * desliga o serviço de segundo plano — a medição continua (o tempo está no
 * cronômetro) e a chegada segue pela leitura com o app aberto e pela cerca.
 * Devolve true quando houve queda, pra tela avisar.
 */
export async function recuperarDoGps(): Promise<boolean> {
  if (!temLocalizacao || !temTarefas) return false;
  let caiu = false;
  try {
    caiu = !!(await ler(CHAVE_LIGANDO).catch(() => null));
    if (caiu) {
      await gravar(CHAVE_SUSPENSO, '1').catch(() => {});
      await apagar(CHAVE_LIGANDO).catch(() => {});
    }
    if (caiu || !servicoSeguro) {
      const loc = L();
      if (await comPrazo(loc.hasStartedLocationUpdatesAsync(TAREFA), 3000, false)) {
        await comPrazo(loc.stopLocationUpdatesAsync(TAREFA), 3000, undefined);
      }
    }
  } catch {
    // segue: o pior caso é o app sem chegada automática
  }
  return caiu;
}

/**
 * Confere AGORA onde você está, se há uma chegada sendo vigiada (2.52.2, dono:
 * "cheguei e não parou"). O Android (Samsung, principalmente) às vezes
 * segura as posições de segundo plano; com o app aberto, esta leitura
 * direta garante que a chegada é vista. Chamada ao abrir/voltar pro app e a
 * cada ~20 s enquanto ele está aberto com a medição rodando.
 */
export async function conferirAgora(): Promise<void> {
  if (!temLocalizacao) return;
  const bruto = await ler(CHAVE_VIGIA).catch(() => null);
  if (!bruto) return;
  try {
    const loc = L();
    const { status } = await loc.getForegroundPermissionsAsync();
    if (status !== 'granted') return;
    const l = await loc.getCurrentPositionAsync({ accuracy: loc.Accuracy.High });
    await registrar([paraPosicao(l)]);
  } catch {
    // GPS desligado ou sem sinal: tenta na próxima
  }
}

/** Há uma chegada sendo vigiada? */
export async function vigiando(): Promise<boolean> {
  return !!(await ler(CHAVE_VIGIA).catch(() => null));
}

export async function pararVigia(): Promise<void> {
  seguindo?.remove();
  seguindo = null;
  await apagar(CHAVE_VIGIA).catch(() => {});
  await pararRastreio();
}

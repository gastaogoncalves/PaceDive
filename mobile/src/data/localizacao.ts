import { requireOptionalNativeModule } from 'expo';
import { PermissionsAndroid, Platform } from 'react-native';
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
 * Começa a vigiar a chegada. Com "o tempo todo", vigia mesmo com o app
 * fechado; senão, só enquanto o app está aberto.
 */
export async function comecarVigia(v: Vigia): Promise<Permissao> {
  if (!temLocalizacao) return 'indisponivel';
  await gravar(CHAVE_VIGIA, JSON.stringify({ ...v, desde: Date.now() }));
  await limparEventos();
  await limparTrajeto();
  const permissao = await pedirPermissao(true);
  if (permissao === 'negada' || permissao === 'indisponivel') return permissao;
  const loc = L();

  if (permissao === 'ok') {
    // Android 13+: sem a permissão de notificação, o aviso fixo "PaceDive
    // medindo o trajeto" não aparece (o botão fica cinza nos Ajustes). O GPS
    // roda do mesmo jeito; é só pra você ver que está medindo.
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
      await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS').catch(() => null);
    }
    // Sem distância mínima: parado no destino o celular continua mandando
    // posição (com 15 m, quem chegava e ficava parado nunca era confirmado).
    await loc.startLocationUpdatesAsync(TAREFA, {
      accuracy: loc.Accuracy.High,
      distanceInterval: 0,
      timeInterval: 8000,
      pausesUpdatesAutomatically: false,
      foregroundService: {
        notificationTitle: 'PaceDive medindo o trajeto',
        notificationBody: v.destino
          ? `Paro sozinho quando você chegar em ${v.destino.nome}.`
          : 'Gravando o caminho pro mapa da rota.',
      },
    });
    if (v.destino) {
      await loc
        .startGeofencingAsync(CERCA, [
          {
            identifier: 'destino',
            latitude: v.destino.lat,
            longitude: v.destino.lng,
            radius: Math.max(v.destino.raio, 100),
            notifyOnEnter: true,
            notifyOnExit: false,
          },
        ])
        .catch(() => {});
    }
    return 'ok';
  }

  seguindo?.remove();
  seguindo = await loc.watchPositionAsync(
    { accuracy: loc.Accuracy.High, distanceInterval: 0, timeInterval: 8000 },
    (l) => {
      registrar([paraPosicao(l)]).then((chegou) => {
        if (chegou) seguindo?.remove();
      });
    },
  );
  return 'so-com-app-aberto';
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

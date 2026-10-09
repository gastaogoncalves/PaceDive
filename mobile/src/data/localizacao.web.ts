import { lerPosicao, type EventoDeLugar, type Posicao, type Vigia } from '../lib/lugares';
import { juntarPonto, type PontoNoTempo } from '../lib/trajeto';

// Versão do site (iPhone): o navegador dá a localização só com a página
// aberta — sem vigia com o app fechado. Mesma interface do nativo.

export const localizacaoExiste = typeof navigator !== 'undefined' && 'geolocation' in navigator;

export type Permissao = 'ok' | 'so-com-app-aberto' | 'negada' | 'indisponivel';

let eventos: EventoDeLugar[] = [];
let trajeto: PontoNoTempo[] = [];

export async function lerTrajeto(): Promise<PontoNoTempo[]> {
  return [...trajeto];
}

export async function limparTrajeto(): Promise<void> {
  trajeto = [];
}
let vigia: Vigia | null = null;
let seguindo: number | null = null;
const ouvintes = new Set<() => void>();

export function quandoOGpsVir(f: () => void): () => void {
  ouvintes.add(f);
  return () => {
    ouvintes.delete(f);
  };
}

export async function lerEventos(): Promise<EventoDeLugar[]> {
  return [...eventos];
}

export async function limparEventos(): Promise<void> {
  eventos = [];
}

export function definirTarefaDeChegada(): void {}

const paraPosicao = (p: GeolocationPosition): Posicao => ({
  lat: p.coords.latitude,
  lng: p.coords.longitude,
  precisao: p.coords.accuracy,
  em: p.timestamp,
});

export async function pedirPermissao(_segundoPlano?: boolean): Promise<Permissao> {
  if (!localizacaoExiste) return 'indisponivel';
  const p = await ondeEstou();
  return p ? 'so-com-app-aberto' : 'negada';
}

export function ondeEstou(): Promise<Posicao | null> {
  if (!localizacaoExiste) return Promise.resolve(null);
  return new Promise((resolve) =>
    navigator.geolocation.getCurrentPosition(
      (p) => resolve(paraPosicao(p)),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 20000 },
    ),
  );
}

export async function comecarVigia(v: Vigia): Promise<Permissao> {
  if (!localizacaoExiste) return 'indisponivel';
  vigia = v;
  eventos = [];
  trajeto = [];
  if (seguindo !== null) navigator.geolocation.clearWatch(seguindo);
  seguindo = navigator.geolocation.watchPosition(
    (p) => {
      if (!vigia || eventos.some((e) => e.tipo === 'chegada')) return;
      trajeto = juntarPonto(trajeto, paraPosicao(p));
      const vistos = eventos.filter((e) => e.tipo === 'ponto').map((e) => e.nome.trim().toLowerCase());
      eventos.push(...lerPosicao(vigia, paraPosicao(p), vistos));
      ouvintes.forEach((f) => f());
    },
    () => {},
    { enableHighAccuracy: true, maximumAge: 10000 },
  );
  return 'so-com-app-aberto';
}

/** No site não há serviço de segundo plano pra recuperar. */
export async function recuperarDoGps(): Promise<boolean> {
  return false;
}

export async function pararVigia(): Promise<void> {
  vigia = null;
  if (seguindo !== null) navigator.geolocation.clearWatch(seguindo);
  seguindo = null;
}

/** No site o watchPosition já roda com a página aberta: nada extra a conferir. */
export async function conferirAgora(): Promise<void> {}

export async function vigiando(): Promise<boolean> {
  return vigia !== null;
}

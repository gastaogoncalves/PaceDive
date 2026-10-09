import { createTiming } from './api';
import { guardarCronometro, lerCronometro } from './cronometroSalvo';
import { lerEventos, lerTrajeto, limparEventos, limparTrajeto, pararVigia, recuperarDoGps } from './localizacao';
import { aplicarEventos, decorrido, meioPrincipal, pontasDoRotulo, trechosDe, type Cronometro, type Registro } from '../lib/contador';
import { trajetoParaSalvar } from '../lib/trajeto';

// O que transforma o cronômetro em medição salva — usado pelo botão "Parar e
// salvar" e pela chegada automática (GPS). Na automática, o tempo é o da
// HORA DA CHEGADA, mesmo que o app só abra muito depois.

export function montarMedicao(c: Cronometro, fim: number): Omit<Registro, 'id'> | null {
  const millis = Math.round(decorrido(c, fim));
  if (millis < 100) return null; // toque acidental
  const partes = trechosDe(c, millis);
  const comPontos = (c.marcas ?? []).length > 0;
  return {
    label: c.rotulo.trim() || 'Sem nome',
    startedAt: new Date(c.inicio).toISOString(),
    seconds: Math.max(1, Math.round(millis / 1000)),
    millis,
    mode: comPontos ? meioPrincipal(partes) : (c.meio ?? null),
    segments: comPontos ? partes : null,
  };
}

/** A medição com o caminho que o GPS gravou (se gravou). */
export async function comTrajeto(m: Omit<Registro, 'id'>, c: Cronometro, fim: number): Promise<Omit<Registro, 'id'>> {
  const path = trajetoParaSalvar(await lerTrajeto(), c.inicio, fim);
  return path ? { ...m, path } : m;
}

/** Depois de salvar ou descartar: o GPS para e o que ele juntou vai fora. */
export async function encerrarGps(): Promise<void> {
  await pararVigia().catch(() => {});
  await limparEventos().catch(() => {});
  await limparTrajeto().catch(() => {});
}

// Ao abrir o app (index.ts): se o último início do GPS derrubou o app, ele
// já é desligado aqui; as Abas perguntam depois pra avisar.
let quedaDoGps: Promise<boolean> = Promise.resolve(false);
export function iniciarRecuperacaoDoGps(): void {
  quedaDoGps = recuperarDoGps().catch(() => false);
}
export const houveQuedaDoGps = (): Promise<boolean> => quedaDoGps;

const ouvintes = new Set<() => void>();
/** A medição em andamento mudou por causa do GPS (ponto marcado ou chegada). */
export function quandoOGpsMudarAMedicao(f: () => void): () => void {
  ouvintes.add(f);
  return () => {
    ouvintes.delete(f);
  };
}

let ocupado = false;

/**
 * Aplica o que o GPS viu à medição em andamento. Chegou: salva e para de
 * vigiar. Devolve o que aconteceu, pra quem chamou avisar.
 */
export async function processarGps(): Promise<{ chegouEm: string; ms: number } | { pontos: string[] } | null> {
  if (ocupado) return null;
  ocupado = true;
  try {
    const crono = await lerCronometro();
    if (!crono) return null;
    const eventos = await lerEventos();
    if (!eventos.length) return null;
    const antes = crono.marcas?.length ?? 0;
    const { crono: novo, chegou } = aplicarEventos(crono, eventos);
    if (chegou) {
      const fim = eventos.find((e) => e.tipo === 'chegada')!;
      const medicao = montarMedicao(novo, fim.em);
      if (medicao) await createTiming(await comTrajeto(medicao, novo, fim.em));
      await guardarCronometro(null);
      await encerrarGps();
      ouvintes.forEach((f) => f());
      return { chegouEm: fim.nome || pontasDoRotulo(novo.rotulo).destino, ms: medicao?.millis ?? 0 };
    }
    const novos = (novo.marcas ?? []).slice(antes).map((m) => m.nome);
    if (novos.length) {
      await guardarCronometro(novo);
      ouvintes.forEach((f) => f());
      return { pontos: novos };
    }
    return null;
  } catch {
    return null; // sem internet: tenta de novo na próxima vez
  } finally {
    ocupado = false;
  }
}

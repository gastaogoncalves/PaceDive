import { createTiming } from './api';
import { guardarCronometro, lerCronometro } from './cronometroSalvo';
import { lerEventos, limparEventos, pararVigia } from './localizacao';
import { aplicarEventos, decorrido, meioPrincipal, pontasDoRotulo, trechosDe, type Cronometro, type Registro } from '../lib/contador';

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
      if (medicao) await createTiming(medicao);
      await guardarCronometro(null);
      await pararVigia();
      await limparEventos();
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

import { apagar, chave, gravar, ler } from './cofre';
import type { Cronometro } from '../lib/contador';

// O cronômetro em andamento fica NO APARELHO, não no servidor.
//
// Ele muda a cada toque (iniciar, pausar, continuar) e precisa estar lá mesmo
// sem internet — no meio do caminho de um lugar pro outro, por exemplo. Só a
// medição terminada vai pro servidor. Como o que se guarda são marcas de
// tempo, fechar o app não para a contagem: na volta, o tempo certo é
// recalculado a partir delas.

const CHAVE = chave('cronometro');

export async function lerCronometro(): Promise<Cronometro | null> {
  try {
    const bruto = await ler(CHAVE);
    if (!bruto) return null;
    const c = JSON.parse(bruto) as Cronometro;
    return typeof c.inicio === 'number' && typeof c.acumulado === 'number' ? c : null;
  } catch {
    return null;
  }
}

export async function guardarCronometro(c: Cronometro | null): Promise<void> {
  try {
    if (c) await gravar(CHAVE, JSON.stringify(c));
    else await apagar(CHAVE);
  } catch {
    // sem cofre, o cronômetro vale enquanto a tela estiver aberta
  }
}

import type { Medicao } from '../lib/atualizacao';

// Mede a internet de agora baixando um pedaço do próprio pacote novo.
//
// Um pedaço (256 KB, pedido com `Range`) e não um arquivo de teste: são
// bytes do mesmo servidor e da mesma rota que o download de verdade vai usar,
// então a medida vale pra ele. Se o servidor ignorar o `Range` e mandar o
// arquivo inteiro, a conta continua certa — só a amostra fica maior.
//
// Rede ruim não pode prender o botão: passou do limite, fica sem estimativa.

const AMOSTRA = 256 * 1024;
const LIMITE_MS = 8000;

export async function medirVelocidade(url: string): Promise<Medicao | null> {
  const ctrl = new AbortController();
  const relogio = setTimeout(() => ctrl.abort(), LIMITE_MS);
  try {
    const inicio = Date.now();
    const res = await fetch(url, {
      headers: { Range: `bytes=0-${AMOSTRA - 1}`, 'Cache-Control': 'no-cache' },
      signal: ctrl.signal,
    });
    const primeiraResposta = Date.now();
    if (!res.ok) return null;
    const corpo = await res.arrayBuffer();
    const fim = Date.now();
    if (corpo.byteLength === 0) return null;
    return {
      bytes: corpo.byteLength,
      latenciaMs: primeiraResposta - inicio,
      transferenciaMs: fim - primeiraResposta,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(relogio);
  }
}

// Tamanho e tempo estimado de uma atualização OTA.
//
// O servidor manda, junto do manifesto, o tamanho de cada arquivo por hash
// (`extra.pacedive.bytes`). O expo-updates não baixa de novo o que o app já
// tem com o mesmo hash — normalmente as fontes e imagens —, então o tamanho
// honesto é só o do que é novo. Quando não dá pra saber o que o app já tem
// (a versão instalada é a do APK, que não traz esses hashes), a conta vira um
// teto: "até X".

export interface Arquivo {
  hash: string;
}

export interface Pacote {
  launchAsset: Arquivo;
  assets: Arquivo[];
  bytes: Record<string, number>;
}

export interface TamanhoDoDownload {
  bytes: number;
  /** false = não deu pra comparar com o instalado; `bytes` é o máximo. */
  exato: boolean;
}

export function tamanhoDoDownload(novo: Pacote, jaTenho: string[]): TamanhoDoDownload {
  const instalados = new Set(jaTenho);
  const arquivos = [novo.launchAsset, ...novo.assets];
  const tamanho = (a: Arquivo) => novo.bytes[a.hash] ?? 0;

  if (instalados.size === 0) {
    return { bytes: arquivos.reduce((s, a) => s + tamanho(a), 0), exato: false };
  }
  return {
    bytes: arquivos.filter((a) => !instalados.has(a.hash)).reduce((s, a) => s + tamanho(a), 0),
    exato: true,
  };
}

/** "850 KB", "3,2 MB". Base 1000, como o celular mostra armazenamento. */
export function formatarBytes(bytes: number): string {
  if (bytes < 1000 * 1000) return `${Math.max(1, Math.round(bytes / 1000))} KB`;
  return `${(bytes / 1000 / 1000).toFixed(1).replace('.', ',')} MB`;
}

export interface Medicao {
  /** Bytes recebidos na amostra. */
  bytes: number;
  /** Do pedido até a primeira resposta, em ms — o custo fixo de cada arquivo. */
  latenciaMs: number;
  /** Da primeira resposta até o último byte, em ms. */
  transferenciaMs: number;
}

/**
 * Segundos estimados pra baixar `bytes` com a velocidade medida.
 *
 * A vazão vem da amostra, e a latência entra uma vez: o expo-updates baixa
 * os arquivos em paralelo, então somar uma por arquivo exageraria a espera.
 * Transferência abaixo de 20 ms é rápida demais pra medir com precisão; aí a
 * amostra inteira, latência incluída, vira o denominador — erra pra mais, que
 * é o lado certo de errar numa estimativa de espera.
 */
export function estimarSegundos(bytes: number, m: Medicao): number {
  const janela = m.transferenciaMs >= 20 ? m.transferenciaMs : m.latenciaMs + m.transferenciaMs;
  const bytesPorMs = m.bytes / Math.max(1, janela);
  return (bytes / bytesPorMs + m.latenciaMs) / 1000;
}

/** "menos de 1 s", "cerca de 4 s", "cerca de 2 min". */
export function formatarEspera(segundos: number): string {
  if (segundos < 1) return 'menos de 1 s';
  if (segundos < 60) return `cerca de ${Math.round(segundos)} s`;
  return `cerca de ${Math.round(segundos / 60)} min`;
}

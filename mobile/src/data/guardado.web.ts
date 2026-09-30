// Site: a mesma cópia, no armazenamento do navegador. Ver guardado.ts.

const PREFIXO = 'pacedive.guardado.';

function resumo(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const chave = (sessao: string, caminho: string) => `${PREFIXO}${resumo(sessao)}-${resumo(caminho)}`;

export async function guardar(sessao: string, caminho: string, dados: unknown): Promise<void> {
  try {
    localStorage.setItem(chave(sessao, caminho), JSON.stringify({ quando: Date.now(), dados }));
  } catch {
    // cheio: fica sem cópia
  }
}

export async function lerGuardado<T>(sessao: string, caminho: string): Promise<{ quando: number; dados: T } | null> {
  try {
    const bruto = localStorage.getItem(chave(sessao, caminho));
    return bruto ? (JSON.parse(bruto) as { quando: number; dados: T }) : null;
  } catch {
    return null;
  }
}

export function apagarGuardado(): void {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIXO))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // nada
  }
}

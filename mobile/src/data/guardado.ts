import { Directory, File, Paths } from 'expo-file-system';

// O que a API respondeu da última vez, GUARDADO NO CELULAR — pra o app abrir
// sem internet (pedido do dono: "abri sem internet e nada rodou, nem o saldo,
// nem o treino"). Cada leitura que dá certo grava a resposta aqui; sem
// internet, `data/api.ts` devolve a última cópia.
//
// Fica na pasta privada do app (só o PaceDive lê). A chave junta a sessão
// (um resumo do token, não o token) com o endereço pedido: outro perfil no
// mesmo aparelho não vê o que é seu. Sair apaga tudo.

const PASTA = 'guardado';

function pasta(): Directory {
  const d = new Directory(Paths.document, PASTA);
  if (!d.exists) d.create({ intermediates: true });
  return d;
}

/** Resumo curto e estável de um texto (FNV-1a), pro nome do arquivo. */
function resumo(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const arquivo = (sessao: string, caminho: string) => new File(pasta(), `${resumo(sessao)}-${resumo(caminho)}.json`);

export async function guardar(sessao: string, caminho: string, dados: unknown): Promise<void> {
  try {
    arquivo(sessao, caminho).write(JSON.stringify({ quando: Date.now(), dados }));
  } catch {
    // disco cheio ou sem pasta: fica sem cópia, o app segue
  }
}

export async function lerGuardado<T>(sessao: string, caminho: string): Promise<{ quando: number; dados: T } | null> {
  try {
    const f = arquivo(sessao, caminho);
    if (!f.exists) return null;
    return JSON.parse(await f.text()) as { quando: number; dados: T };
  } catch {
    return null;
  }
}

/** Sair do perfil: nada do que era seu fica no aparelho. */
export function apagarGuardado(): void {
  try {
    const d = new Directory(Paths.document, PASTA);
    if (d.exists) d.delete();
  } catch {
    // nada a apagar
  }
}

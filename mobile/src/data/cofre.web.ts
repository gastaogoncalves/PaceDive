// O cofre na web: `localStorage` do próprio site.
//
// O navegador não tem keystore — o SecureStore nem existe aqui. O
// `localStorage` fica preso à origem (só páginas deste endereço o leem), e o
// que protege o token contra script alheio é a política de conteúdo que o
// servidor manda junto com o site (`next.config.ts`): ela só deixa rodar o
// nosso próprio JavaScript.
//
// Leitura e escrita vão em try: o Safari em navegação privada, ou com os
// dados do site bloqueados, lança exceção em vez de guardar. Nesse caso o app
// segue funcionando e só pede a senha de novo na próxima visita.

const PREFIXO = 'pacedive.';

export function chave(nome: string): string {
  return PREFIXO + nome;
}

export async function ler(chaveNova: string): Promise<string | null> {
  try {
    return window.localStorage.getItem(chaveNova);
  } catch {
    return null;
  }
}

export async function gravar(chaveNova: string, valor: string): Promise<void> {
  try {
    window.localStorage.setItem(chaveNova, valor);
  } catch {
    // sem onde guardar: a sessão vale até fechar a aba
  }
}

export async function apagar(chaveNova: string): Promise<void> {
  try {
    window.localStorage.removeItem(chaveNova);
  } catch {
    // nada guardado, nada a apagar
  }
}

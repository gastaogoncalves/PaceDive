import * as SecureStore from 'expo-secure-store';

// As chaves do SecureStore eram `rotina.*`, do nome antigo do app, e passaram a
// ser `pacedive.*`. Quem já tinha o app instalado guardou tudo nas antigas:
// sem a migração, a troca de nome deslogava a pessoa e esquecia a digital.
//
// A leitura procura a chave nova e, se não achar, traz o valor da antiga pra
// nova. A exclusão apaga as duas — apagar só a nova faria a antiga
// "ressuscitar" a sessão no próximo `ler`, depois de a pessoa ter saído.

const PREFIXO = 'pacedive.';
const PREFIXO_ANTIGO = 'rotina.';

const antiga = (chave: string) => PREFIXO_ANTIGO + chave.slice(PREFIXO.length);

export function chave(nome: string): string {
  return PREFIXO + nome;
}

export async function ler(chaveNova: string): Promise<string | null> {
  const atual = await SecureStore.getItemAsync(chaveNova);
  if (atual !== null) return atual;

  const velha = await SecureStore.getItemAsync(antiga(chaveNova));
  if (velha === null) return null;
  await SecureStore.setItemAsync(chaveNova, velha);
  await SecureStore.deleteItemAsync(antiga(chaveNova)).catch(() => {});
  return velha;
}

export function gravar(chaveNova: string, valor: string): Promise<void> {
  return SecureStore.setItemAsync(chaveNova, valor);
}

export async function apagar(chaveNova: string): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(chaveNova).catch(() => {}),
    SecureStore.deleteItemAsync(antiga(chaveNova)).catch(() => {}),
  ]);
}

// Os bancos cujas notificações o leitor do celular entende (pacote do app no
// Android → nome na tela). A lista que o APK realmente lê mora no Kotlin
// (`BANCOS` em modules/leitor-banco/.../LeitorDeNotificacoes.kt) e a leitura
// do texto no servidor (api/src/lib/notificacaoBanco.ts): banco novo = os
// três lugares.
export const BANCOS_LIDOS: Record<string, string> = {
  'com.nu.production': 'Nubank',
};

export function nomeDoBanco(pacote: string): string {
  return BANCOS_LIDOS[pacote] ?? 'Banco';
}

/** "Nubank" / "Nubank e Inter" / "Nubank, Inter e Itaú". */
export function bancosLidos(): string {
  const nomes = Object.values(BANCOS_LIDOS);
  return nomes.length <= 1 ? (nomes[0] ?? '') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
}

import { AppState } from 'react-native';
import * as Updates from 'expo-updates';

// Atualização (OTA) que chega SEM precisar fechar o app de verdade.
//
// O app baixa a versão nova ao abrir, mas só a usa na próxima vez que ele
// abre do zero — e o Android quase nunca fecha o app de verdade. Resultado: o
// dono ficava várias versões atrás ("ainda não vejo a animação ao trocar de
// aba"). Agora: ao abrir e ao voltar pro app (no máximo a cada 10 min), procura
// versão nova e baixa; baixou, ela entra na próxima vez que você SAI do app
// (vai pro fundo) — na volta, já é a nova. Nunca recarrega na sua frente.

const INTERVALO = 10 * 60 * 1000;
let ultima = 0;
let pronta = false;

async function procurar(): Promise<void> {
  if (!Updates.isEnabled || __DEV__ || Date.now() - ultima < INTERVALO) return;
  ultima = Date.now();
  try {
    const r = await Updates.checkForUpdateAsync();
    if (!r.isAvailable) return;
    const baixada = await Updates.fetchUpdateAsync();
    if (baixada.isNew) pronta = true;
  } catch {
    // sem internet ou já baixando: tenta na próxima volta
  }
}

/** Liga no começo do app. Devolve o desligar. */
export function ligarAtualizacaoAutomatica(): () => void {
  procurar();
  const sub = AppState.addEventListener('change', (estado) => {
    if (estado === 'background' && pronta) {
      pronta = false;
      Updates.reloadAsync().catch(() => {});
    } else if (estado === 'active') {
      procurar();
    }
  });
  return () => sub.remove();
}

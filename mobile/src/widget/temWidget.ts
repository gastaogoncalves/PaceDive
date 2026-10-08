import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

// A peça nativa do widget só existe a partir do APK que a trouxe. O app
// instalado antes recebe o mesmo JavaScript pela atualização automática — e
// importar a biblioteca sem a peça derruba o app na abertura. Por isso tudo
// do widget é carregado com `require` só depois desta conferência.
export const temWidget =
  Platform.OS === 'android' && (TurboModuleRegistry.get('AndroidWidget') != null || NativeModules.AndroidWidget != null);

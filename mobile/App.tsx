import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationBar } from 'expo-navigation-bar';
import { useFonts } from 'expo-font';
import { Sora_600SemiBold, Sora_700Bold } from '@expo-google-fonts/sora';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_700Bold,
} from '@expo-google-fonts/manrope';
import { RootNavigator } from './src/navigation/RootNavigator';
import { LoginScreen } from './src/screens/LoginScreen';
import { TrancaScreen } from './src/screens/TrancaScreen';
import { Avisos, ConviteBiometria, Dialogos } from './src/components';
import { AuthProvider, useAuth } from './src/data/AuthContext';
import { PALETA_CLARA, TemaProvider, TransicaoDeTema, useCores } from './src/theme';
import { registrarRaizDoApp } from './src/theme/TransicaoDeTema';
import { ligarAtualizacaoAutomatica } from './src/data/atualizacaoAutomatica';


export default function App() {
  // Sora (títulos) e Manrope (corpo) vinham do protótipo mas nunca eram
  // carregadas — o theme só declarava `undefined` e o app caía na fonte do sistema.
  const [fontsLoaded, fontError] = useFonts({
    Sora_600SemiBold,
    Sora_700Bold,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_700Bold,
  });

  // Versão nova (OTA) entra quando você sai do app e volta — sem precisar
  // fechar de verdade (data/atualizacaoAutomatica.ts).
  useEffect(() => ligarAtualizacaoAutomatica(), []);

  // Se a fonte falhar, segue com a do sistema em vez de travar o app numa tela vazia.
  // Antes das fontes, ainda não há tema carregado: vale o padrão, que é o
  // claro. Um fundo escuro aqui piscava a cada abertura.
  if (!fontsLoaded && !fontError) {
    return <View style={{ flex: 1, backgroundColor: PALETA_CLARA.surface }} />;
  }

  return (
    <SafeAreaProvider>
      {/* Esconde a barra de navegação do Android (no-op no iOS). Ela reaparece
          quando você desliza da borda de baixo e some de novo sozinha. O tab bar
          continua somando o inset, que passa a ser ~0 com a barra escondida. */}
      <AuthProvider>
        <TemaProvider>
          <Raiz />
        </TemaProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

// Enquanto a sessão é restaurada do keystore, segura numa tela vazia — piscar
// o login e depois o app seria pior que esperar 100ms.
function Raiz() {
  const { profile, carregando, trancado } = useAuth();
  const colors = useCores();

  return (
    <>
      {/* StatusBar e barra de navegação seguem o tema escolhido */}
      <StatusBar style={colors.esquema === 'light' ? 'dark' : 'light'} />
      {Platform.OS === 'android' && (
        <NavigationBar hidden style={colors.esquema === 'light' ? 'dark' : 'light'} />
      )}
      {/* A raiz fotografável: a revelação do tema tira foto dela (e não da
          própria camada da revelação, que fica fora). */}
      <View style={{ flex: 1 }} collapsable={false} ref={registrarRaizDoApp}>
      <Dialogos />
      {carregando ? (
        <View style={{ flex: 1, backgroundColor: colors.surface }} />
      ) : profile && trancado ? (
        // Sessão válida, mas atrás da digital: o app nem monta antes do dedo.
        <TrancaScreen />
      ) : profile ? (
        <>
          <RootNavigator />
          {/* Convida a ligar a digital uma vez, logo depois de entrar. */}
          <ConviteBiometria />
        </>
      ) : (
        <LoginScreen />
      )}

      <Avisos />
      </View>

      {/* Por último de propósito: a onda da troca de tema passa por cima de
          tudo, inclusive da tela de login e dos diálogos. */}
      <TransicaoDeTema />
    </>
  );
}

import React from 'react';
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
import { AuthProvider, useAuth } from './src/data/AuthContext';
import { colors } from './src/theme';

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

  // Se a fonte falhar, segue com a do sistema em vez de travar o app numa tela vazia.
  if (!fontsLoaded && !fontError) {
    return <View style={{ flex: 1, backgroundColor: colors.surface }} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {/* Esconde a barra de navegação do Android (no-op no iOS). Ela reaparece
          quando você desliza da borda de baixo e some de novo sozinha. O tab bar
          continua somando o inset, que passa a ser ~0 com a barra escondida. */}
      {Platform.OS === 'android' && <NavigationBar hidden style="light" />}
      <AuthProvider>
        <Raiz />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

// Enquanto a sessão é restaurada do keystore, segura numa tela vazia — piscar
// o login e depois o app seria pior que esperar 100ms.
function Raiz() {
  const { profile, carregando } = useAuth();
  if (carregando) return <View style={{ flex: 1, backgroundColor: colors.surface }} />;
  return profile ? <RootNavigator /> : <LoginScreen />;
}

import React from 'react';
import { NavigationContainer, DarkTheme, DefaultTheme, Theme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AvatarPerfil } from '../components';
import { HojeScreen } from '../screens/HojeScreen';
import { TarefasScreen } from '../screens/TarefasScreen';
import { RotinaScreen } from '../screens/RotinaScreen';
import { TreinoScreen } from '../screens/TreinoScreen';
import { BancoExerciciosScreen } from '../screens/BancoExerciciosScreen';
import { FinanceiroScreen } from '../screens/FinanceiroScreen';
import { PatrimonioScreen } from '../screens/PatrimonioScreen';
import { MaisScreen } from '../screens/MaisScreen';
import { CalendarioScreen } from '../screens/CalendarioScreen';
import { ComprasScreen } from '../screens/ComprasScreen';
import { LeitorNotaScreen } from '../screens/LeitorNotaScreen';
import { WishlistScreen } from '../screens/WishlistScreen';
import { NotasScreen } from '../screens/NotasScreen';
import { PerfilScreen } from '../screens/PerfilScreen';
import { radius, spacing, type, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import type {
  FinanceiroStackParamList,
  MaisStackParamList,
  RootTabParamList,
  RotinaStackParamList,
} from './types';

const Tab = createBottomTabNavigator<RootTabParamList>();
const MaisStack = createNativeStackNavigator<MaisStackParamList>();
const RotinaStack = createNativeStackNavigator<RotinaStackParamList>();
const FinanceiroStack = createNativeStackNavigator<FinanceiroStackParamList>();

// Tema e cabeçalho derivam da paleta ATIVA, não de constantes de módulo:
// o tema claro precisa trocar isso em tempo de execução.
const criarNavTheme = (colors: Paleta): Theme => ({
  ...(colors.esquema === 'light' ? DefaultTheme : DarkTheme),
  colors: {
    ...(colors.esquema === 'light' ? DefaultTheme.colors : DarkTheme.colors),
    background: colors.surface,
    card: colors.surface,
    text: colors.onSurface,
    border: colors.outlineVariant,
    primary: colors.primary,
    notification: colors.danger,
  },
});

const criarHeaderOptions = (colors: Paleta) =>
  ({
    headerStyle: { backgroundColor: colors.surface },
    headerTintColor: colors.onSurface,
    headerTitleStyle: type.heading,
    headerShadowVisible: false,
    // avatar no canto de toda tela: o Perfil deixou de ser item escondido
    headerRight: () => <AvatarPerfil />,
    headerRightContainerStyle: { paddingRight: spacing.lg },
  }) as const;

function MaisNavigator() {
  const colors = useCores();
  const headerOptions = criarHeaderOptions(colors);
  return (
    <MaisStack.Navigator screenOptions={{ ...headerOptions, animation: 'slide_from_right' }}>
      {/* MaisHome PRIMEIRO: é a tela inicial da aba. O Perfil mora aqui só
          pra ser alcançável pelo avatar, não pra abrir no lugar do menu. */}
      <MaisStack.Screen name="MaisHome" component={MaisScreen} options={{ title: 'Mais' }} />
      <MaisStack.Screen name="Perfil" component={PerfilScreen} options={{ title: 'Perfil' }} />
      <MaisStack.Screen name="Compras" component={ComprasScreen} options={{ title: 'Lista de compras' }} />
      <MaisStack.Screen name="LeitorNota" component={LeitorNotaScreen} options={{ title: 'Ler nota fiscal' }} />
      <MaisStack.Screen name="Wishlist" component={WishlistScreen} options={{ title: 'Wishlist' }} />
      <MaisStack.Screen name="Calendario" component={CalendarioScreen} options={{ title: 'Calendário' }} />
      <MaisStack.Screen name="Notas" component={NotasScreen} options={{ title: 'Notas' }} />
    </MaisStack.Navigator>
  );
}

function RotinaNavigator() {
  const colors = useCores();
  const headerOptions = criarHeaderOptions(colors);
  return (
    <RotinaStack.Navigator screenOptions={{ ...headerOptions, animation: 'slide_from_right' }}>
      <RotinaStack.Screen name="RotinaHome" component={RotinaScreen} options={{ title: 'Rotina' }} />
      <RotinaStack.Screen name="Treino" component={TreinoScreen} options={{ title: 'Treino' }} />
      <RotinaStack.Screen
        name="BancoExercicios"
        component={BancoExerciciosScreen}
        options={{ title: 'Banco de exercícios' }}
      />
    </RotinaStack.Navigator>
  );
}

function FinanceiroNavigator() {
  const colors = useCores();
  const headerOptions = criarHeaderOptions(colors);
  return (
    <FinanceiroStack.Navigator screenOptions={{ ...headerOptions, animation: 'slide_from_right' }}>
      <FinanceiroStack.Screen
        name="FinanceiroHome"
        component={FinanceiroScreen}
        options={{ title: 'Financeiro' }}
      />
      <FinanceiroStack.Screen
        name="Patrimonio"
        component={PatrimonioScreen}
        options={{ title: 'Patrimônio' }}
      />
      <FinanceiroStack.Screen
        name="LeitorNota"
        component={LeitorNotaScreen}
        options={{ title: 'Gasto pelo QR code' }}
      />
    </FinanceiroStack.Navigator>
  );
}

const ICONS: Record<keyof RootTabParamList, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  Home: ['home', 'home-outline'],
  Tarefas: ['checkbox', 'checkbox-outline'],
  Rotina: ['barbell', 'barbell-outline'],
  Financeiro: ['wallet', 'wallet-outline'],
  Mais: ['ellipsis-horizontal-circle', 'ellipsis-horizontal-circle-outline'],
};

// Tab bar em vez de stack puro: antes, ir de Tarefas a Financeiro exigia voltar
// pra Home. HIG e Material recomendam tab bar pra 3–5 destinos de topo.
export function RootNavigator() {
  // O Android desenha a barra de sistema (gestos ou 3 botões) por cima do app.
  // Sem somar esse inset, o tab bar fica embaixo dela e os toques se perdem.
  const insets = useSafeAreaInsets();
  const colors = useCores();
  const navTheme = criarNavTheme(colors);
  const headerOptions = criarHeaderOptions(colors);
  const estilosTab = criarEstilosTab(colors);

  return (
    <NavigationContainer theme={navTheme}>
      <Tab.Navigator
        initialRouteName="Home"
        screenOptions={({ route }) => ({
          ...headerOptions,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.onSurfaceMuted,
          tabBarStyle: {
            backgroundColor: colors.surfaceLow,
            borderTopColor: colors.outlineVariant,
            borderTopWidth: StyleSheet.hairlineWidth,
            height: 62 + insets.bottom,
            paddingBottom: Math.max(insets.bottom, 8),
            paddingTop: 6,
          },
          tabBarLabelStyle: { ...type.caption, fontSize: 11 },
          // Trocar de aba volta a aba pro início. Sem isso a pilha fica salva
          // e você reabre "Rotina" no Banco de exercícios em vez da Rotina.
          unmountOnBlur: true,
          // Indicador ACIMA do ícone, não em volta: a pílula envolvendo o
          // ícone o cobria e ficava pesada.
          tabBarIcon: ({ color, size, focused }) => {
            const [active, inactive] = ICONS[route.name];
            return (
              <View style={estilosTab.item}>
                <View style={[estilosTab.marca, focused && estilosTab.marcaAtiva]} />
                <Ionicons name={focused ? active : inactive} size={size - 2} color={color} />
              </View>
            );
          },
        })}
      >
        {/* Hoje no CENTRO: é a tela mais usada e fica no alcance do polegar */}
        <Tab.Screen name="Tarefas" component={TarefasScreen} />
        <Tab.Screen name="Rotina" component={RotinaNavigator} options={{ headerShown: false }} />
        <Tab.Screen name="Home" component={HojeScreen} options={{ headerShown: false }} />
        <Tab.Screen name="Financeiro" component={FinanceiroNavigator} options={{ headerShown: false }} />
        <Tab.Screen name="Mais" component={MaisNavigator} options={{ headerShown: false }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

const criarEstilosTab = (colors: Paleta) =>
  StyleSheet.create({
  item: { alignItems: 'center', gap: 5 },
  // barra fina no topo do item; invisível quando a aba não está ativa, mas
  // ocupando o mesmo espaço, pra o ícone não pular ao trocar de aba
  marca: { width: 22, height: 3, borderRadius: 2, backgroundColor: 'transparent' },
  marcaAtiva: { backgroundColor: colors.primary },
});

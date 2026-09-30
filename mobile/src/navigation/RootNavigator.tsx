import React, { useEffect, useRef } from 'react';
import { NavigationContainer, DarkTheme, DefaultTheme, Theme } from '@react-navigation/native';
import { BottomTabBar, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { PlatformPressable } from '@react-navigation/elements';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Animated, AppState, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AvatarPerfil, GotaNaBarra, OlhoDosValores } from '../components';
import { chegouDoBanco, ouvirLeitor } from '../data/leitorBanco';
import { limparCache } from '../data/api';
import { avisarNaBarra } from '../data/avisoNaBarra';
import { tokenAtual } from '../data/session';
import { processarGps } from '../data/medicaoAutomatica';
import { quandoOGpsVir } from '../data/localizacao';
import { avisar } from '../components';
import { formatarRelogio } from '../lib/contador';
import { MOLA, SAIDA } from '../lib/movimento';
import { HojeScreen } from '../screens/HojeScreen';
import { TarefasScreen } from '../screens/TarefasScreen';
import { MercadoScreen } from '../screens/MercadoScreen';
import { RotinaScreen } from '../screens/RotinaScreen';
import { ContadorScreen } from '../screens/ContadorScreen';
import { LugaresScreen } from '../screens/LugaresScreen';
import { RotaScreen } from '../screens/RotaScreen';
import { TreinoScreen } from '../screens/TreinoScreen';
import { BancoExerciciosScreen } from '../screens/BancoExerciciosScreen';
import { FinanceiroScreen } from '../screens/FinanceiroScreen';
import { PatrimonioScreen } from '../screens/PatrimonioScreen';
import { CalendarioScreen } from '../screens/CalendarioScreen';
import { ComprasScreen } from '../screens/ComprasScreen';
import { LeitorNotaScreen } from '../screens/LeitorNotaScreen';
import { GraficoScreen } from '../screens/GraficoScreen';
import { WishlistScreen } from '../screens/WishlistScreen';
import { NotasScreen } from '../screens/NotasScreen';
import { PerfilScreen } from '../screens/PerfilScreen';
import { PersonalizacaoScreen } from '../screens/PersonalizacaoScreen';
import { ConfiguracoesScreen } from '../screens/ConfiguracoesScreen';
import { SobreScreen } from '../screens/SobreScreen';
import { AvaliarScreen } from '../screens/AvaliarScreen';
import { AmigosScreen } from '../screens/AmigosScreen';
import { AmigoScreen } from '../screens/AmigoScreen';
import { ConversaScreen } from '../screens/ConversaScreen';
import { radius, spacing, type, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import type {
  FinanceiroStackParamList,
  TarefasStackParamList,
  RootStackParamList,
  RootTabParamList,
  RotinaStackParamList,
} from './types';

const RootStack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<RootTabParamList>();
const TarefasStack = createNativeStackNavigator<TarefasStackParamList>();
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
    // O título da tela na cor da marca, e por isso ele cresceu.
    //
    // A regra de contraste trata texto GRANDE (>= 18,66px em negrito) com
    // piso de 3:1, e pequeno com 4,5:1. No tamanho antigo — 17px — o laranja
    // vivo reprovaria e teria que escurecer. Em 20px negrito ele passa, e de
    // quebra o cabeçalho ganha o peso que tem nas referências.
    headerTintColor: colors.primary,
    headerTitleStyle: type.title,
    headerShadowVisible: false,
    // avatar no canto de toda tela: o Perfil deixou de ser item escondido
    headerRight: () => <AvatarPerfil />,
    headerRightContainerStyle: { paddingRight: spacing.lg },
  }) as const;

function TarefasNavigator() {
  const colors = useCores();
  const headerOptions = criarHeaderOptions(colors);
  return (
    <TarefasStack.Navigator screenOptions={{ ...headerOptions, animation: 'slide_from_right' }}>
      <TarefasStack.Screen name="TarefasHome" component={TarefasScreen} options={{ title: 'Tarefas' }} />
      <TarefasStack.Screen
        name="Calendario"
        component={CalendarioScreen}
        options={{ title: 'Calendário' }}
      />
    </TarefasStack.Navigator>
  );
}

function RotinaNavigator() {
  const colors = useCores();
  const headerOptions = criarHeaderOptions(colors);
  return (
    <RotinaStack.Navigator screenOptions={{ ...headerOptions, animation: 'slide_from_right' }}>
      <RotinaStack.Screen name="RotinaHome" component={RotinaScreen} options={{ title: 'Rotina' }} />
      <RotinaStack.Screen name="Treino" component={TreinoScreen} options={{ title: 'Treino' }} />
      <RotinaStack.Screen name="Contador" component={ContadorScreen} options={{ title: 'Contador' }} />
      <RotinaStack.Screen name="Lugares" component={LugaresScreen} options={{ title: 'Seus lugares' }} />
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
    <FinanceiroStack.Navigator
      screenOptions={{
        ...headerOptions,
        animation: 'slide_from_right',
        // O olho de ocultar valores fica no canto direito, ao lado da foto,
        // em toda tela do Financeiro.
        headerRight: () => (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <OlhoDosValores />
            <AvatarPerfil />
          </View>
        ),
      }}
    >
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
      <FinanceiroStack.Screen name="Mercado" component={MercadoScreen} options={{ title: 'Mercado' }} />
      <FinanceiroStack.Screen
        name="Compras"
        component={ComprasScreen}
        options={{ title: 'Lista de compras' }}
      />
      <FinanceiroStack.Screen
        name="LeitorNota"
        component={LeitorNotaScreen}
        options={{ title: 'Ler cupom fiscal' }}
      />
      <FinanceiroStack.Screen name="Wishlist" component={WishlistScreen} options={{ title: 'Wishlist' }} />
      <FinanceiroStack.Screen
        name="Grafico"
        component={GraficoScreen}
        options={{ title: 'Gráficos' }}
      />
    </FinanceiroStack.Navigator>
  );
}

const ICONS: Record<keyof RootTabParamList, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  Home: ['home', 'home-outline'],
  Tarefas: ['checkbox', 'checkbox-outline'],
  Rotina: ['barbell', 'barbell-outline'],
  Financeiro: ['wallet', 'wallet-outline'],
  Notas: ['document-text', 'document-text-outline'],
};

// Tab bar em vez de stack puro: antes, ir de Tarefas a Financeiro exigia voltar
// pra Home. HIG e Material recomendam tab bar pra 3–5 destinos de topo.
function Abas() {
  // O Android desenha a barra de sistema (gestos ou 3 botões) por cima do app.
  // Sem somar esse inset, o tab bar fica embaixo dela e os toques se perdem.
  const insets = useSafeAreaInsets();
  const colors = useCores();
  const navTheme = criarNavTheme(colors);
  const headerOptions = criarHeaderOptions(colors);
  const estilosTab = criarEstilosTab(colors);

  // Notificação do Nubank que o leitor do celular mandou pro servidor com o
  // app aberto: virou gasto/entrada → "+1" no Financeiro; e quem está na
  // tela recarrega.
  useEffect(
    () =>
      ouvirLeitor(tokenAtual, (status) => {
        limparCache();
        if (status === 'lancada') avisarNaBarra('Financeiro');
        chegouDoBanco(status);
      }),
    [],
  );

  // Contador com chegada automática: o que o GPS viu (mesmo com o app
  // fechado) é aplicado aqui, em qualquer tela — chegou, salva e avisa.
  useEffect(() => {
    const verificar = () =>
      processarGps().then((r) => {
        if (!r) return;
        limparCache();
        if ('chegouEm' in r) {
          avisar(`Chegou em ${r.chegouEm} · ${formatarRelogio(r.ms)}`);
          avisarNaBarra('Rotina');
        } else if (r.pontos.length) avisar(`Ponto marcado: ${r.pontos.join(', ')}`);
      });
    verificar();
    const tira = quandoOGpsVir(verificar);
    const app = AppState.addEventListener('change', (e) => e === 'active' && verificar());
    return () => {
      tira();
      app.remove();
    };
  }, []);

  return (
    <Tab.Navigator
        initialRouteName="Home"
        tabBar={(props) => (
          <View>
            <BottomTabBar {...props} />
            <GotaNaBarra />
          </View>
        )}
        screenOptions={({ route }) => ({
          ...headerOptions,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.onSurfaceMuted,
          tabBarStyle: {
            backgroundColor: colors.surfaceLow,
            borderTopColor: colors.outlineVariant,
            borderTopWidth: StyleSheet.hairlineWidth,
            // No navegador o rótulo mede um pouco mais que no Android e saía
            // cortado embaixo; a folga extra é só pra web.
            height: (Platform.OS === 'web' ? 70 : 62) + insets.bottom,
            paddingBottom: Math.max(insets.bottom, 8),
            paddingTop: 6,
          },
          tabBarLabelStyle: type.tabLabel,
          // Trocar de aba volta a aba pro início. Sem isso a pilha fica salva
          // e você reabre "Rotina" no Banco de exercícios em vez da Rotina.
          //
          // O nome certo nesta versão é `popToTopOnBlur`. Aqui estava
          // `unmountOnBlur`, que existiu até a v6 e na v7 é simplesmente
          // IGNORADO — opção desconhecida não dá erro, então o código dizia
          // uma coisa e o app fazia outra, e a aba continuava guardando onde
          // parou. É também mais barato que o antigo: volta a pilha ao topo
          // sem desmontar a tela, então não refaz as buscas ao sair.
          popToTopOnBlur: true,
          // Sem o círculo cinza do Android ao tocar na aba (pedido do dono): o
          // tracinho laranja e a troca de tela já dizem que tocou.
          tabBarButton: (props) => <PlatformPressable {...props} android_ripple={{ color: 'transparent' }} pressOpacity={1} />,
          // Trocar de aba ANIMA (pedido do dono: nada instantâneo): a tela que
          // sai desliza 40 px pro lado de onde veio a nova e some; a nova
          // entra do outro lado. 320 ms, curva de saída do app, motor nativo.
          animation: 'shift',
          transitionSpec: { animation: 'timing', config: { duration: 320, easing: SAIDA } },
          sceneStyleInterpolator: ({ current }) => ({
            sceneStyle: {
              // A que sai some antes (até 60% do caminho) — sem as duas
              // telas sobrepostas no meio, como um fantasma.
              opacity: current.progress.interpolate({ inputRange: [-1, -0.6, 0, 0.6, 1], outputRange: [0, 0, 1, 0, 0] }),
              transform: [
                { translateX: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [-40, 0, 40] }) },
              ],
            },
          }),
          // Indicador ACIMA do ícone, não em volta: a pílula envolvendo o
          // ícone o cobria e ficava pesada.
          tabBarIcon: ({ color, size, focused }) => {
            const [active, inactive] = ICONS[route.name];
            return (
              <View style={estilosTab.item}>
                <MarcaDaAba ativa={focused} estilo={[estilosTab.marca, estilosTab.marcaAtiva]} />
                <Ionicons name={focused ? active : inactive} size={size - 2} color={color} />
              </View>
            );
          },
        })}
      >
        {/* Hoje no CENTRO: é a tela mais usada e fica no alcance do polegar */}
        <Tab.Screen name="Tarefas" component={TarefasNavigator} options={{ headerShown: false }} />
        <Tab.Screen name="Rotina" component={RotinaNavigator} options={{ headerShown: false }} />
        <Tab.Screen name="Home" component={HojeScreen} options={{ headerShown: false }} />
        <Tab.Screen name="Financeiro" component={FinanceiroNavigator} options={{ headerShown: false }} />
        <Tab.Screen name="Notas" component={NotasScreen} />
    </Tab.Navigator>
  );
}

// A raiz: as abas, e o Perfil deslizando por cima delas.
export function RootNavigator() {
  const colors = useCores();
  const navTheme = criarNavTheme(colors);
  const headerOptions = criarHeaderOptions(colors);

  return (
    <NavigationContainer theme={navTheme}>
      <RootStack.Navigator>
        <RootStack.Screen name="Tabs" component={Abas} options={{ headerShown: false }} />
        <RootStack.Screen
          name="Perfil"
          component={PerfilScreen}
          options={{
            // Gaveta lateral por cima das abas (components/Gaveta.tsx faz a
            // animação e o véu; a rota só fica transparente por baixo).
            headerShown: false,
            presentation: 'transparentModal',
            animation: 'none',
            contentStyle: { backgroundColor: 'transparent' },
          }}
        />
        <RootStack.Screen
          name="Rota"
          component={RotaScreen}
          options={{
            // O card do Contador vira esta tela (components/CardQueViraTela):
            // a rota só fica transparente; a animação é da própria tela.
            headerShown: false,
            presentation: 'transparentModal',
            animation: 'none',
            contentStyle: { backgroundColor: 'transparent' },
          }}
        />
        {(
          [
            ['Personalizacao', PersonalizacaoScreen, 'Personalização'],
            ['Configuracoes', ConfiguracoesScreen, 'Configurações'],
            ['Sobre', SobreScreen, 'Sobre'],
            ['Avaliar', AvaliarScreen, 'Avaliar o app'],
            ['Amigos', AmigosScreen, 'Amigos'],
            ['Amigo', AmigoScreen, 'Amigo'],
            ['Conversa', ConversaScreen, 'Conversa'],
          ] as const
        ).map(([nome, componente, titulo]) => (
          <RootStack.Screen
            key={nome}
            name={nome}
            component={componente}
            options={{
              ...headerOptions,
              title: titulo,
              headerRight: undefined,
              presentation: 'card',
              animation: 'slide_from_right',
            }}
          />
        ))}
      </RootStack.Navigator>
    </NavigationContainer>
  );
}

/**
 * O tracinho laranja em cima do ícone da aba ativa: cresce do meio pra fora
 * (mola) ao entrar e encolhe ao sair, em vez de aparecer/sumir de uma vez.
 */
function MarcaDaAba({ ativa, estilo }: { ativa: boolean; estilo: object[] }) {
  const v = useRef(new Animated.Value(ativa ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: ativa ? 1 : 0,
      duration: ativa ? 420 : 200,
      easing: ativa ? MOLA : SAIDA,
      useNativeDriver: true,
    }).start();
  }, [ativa, v]);
  return <Animated.View style={[...estilo, { opacity: v, transform: [{ scaleX: v }] }]} />;
}

const criarEstilosTab = (colors: Paleta) =>
  StyleSheet.create({
  item: { alignItems: 'center', gap: 5 },
  // barra fina no topo do item; invisível quando a aba não está ativa, mas
  // ocupando o mesmo espaço, pra o ícone não pular ao trocar de aba
  marca: { width: 22, height: 3, borderRadius: 2, backgroundColor: 'transparent' },
  marcaAtiva: { backgroundColor: colors.primary },
});

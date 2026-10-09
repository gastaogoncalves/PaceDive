import React, { useEffect } from 'react';
import { NavigationContainer, DarkTheme, DefaultTheme, Theme } from '@react-navigation/native';
import { BottomTabBar, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { PlatformPressable } from '@react-navigation/elements';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppState, Linking, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AvatarPerfil, GotaNaBarra, OlhoDosValores } from '../components';
import { BarraComTracinho, LugarDoTracinho } from '../components/IndicadorDaAba';
import { chegouDoBanco, ouvirLeitor } from '../data/leitorBanco';
import { limparCache, quandoFicarSemInternet } from '../data/api';
import { avisarNaBarra } from '../data/avisoNaBarra';
import { tokenAtual } from '../data/session';
import { houveQuedaDoGps, processarGps } from '../data/medicaoAutomatica';
import { conferirAgora, quandoOGpsVir, vigiando } from '../data/localizacao';
import { avisar } from '../components';
import { formatarRelogio } from '../lib/contador';
import { HojeScreen } from '../screens/HojeScreen';
import { FinanceiroAbas, RotinaAbas, TarefasAbas } from '../screens/AbasInternas';
import { CalendarioScreen } from '../screens/CalendarioScreen';
import { LugaresScreen } from '../screens/LugaresScreen';
import { RotaScreen } from '../screens/RotaScreen';
import { BancoExerciciosScreen } from '../screens/BancoExerciciosScreen';
import { PatrimonioScreen } from '../screens/PatrimonioScreen';
import { ComprasScreen } from '../screens/ComprasScreen';
import { LeitorNotaScreen } from '../screens/LeitorNotaScreen';
import { GraficoScreen } from '../screens/GraficoScreen';
import { SemCategoriaScreen } from '../screens/SemCategoriaScreen';
import { ComprasFeitasScreen } from '../screens/ComprasFeitasScreen';
import { CompraScreen } from '../screens/CompraScreen';
import { WishlistScreen } from '../screens/WishlistScreen';
import { TreinoScreen } from '../screens/TreinoScreen';
import { PerfilScreen } from '../screens/PerfilScreen';
import { PersonalizacaoScreen } from '../screens/PersonalizacaoScreen';
import { ConfiguracoesScreen } from '../screens/ConfiguracoesScreen';
import { LancamentoAutomaticoScreen } from '../screens/LancamentoAutomaticoScreen';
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
  TreinoStackParamList,
} from './types';

const RootStack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<RootTabParamList>();
const TarefasStack = createNativeStackNavigator<TarefasStackParamList>();
const RotinaStack = createNativeStackNavigator<RotinaStackParamList>();
const TreinoStack = createNativeStackNavigator<TreinoStackParamList>();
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
      <TarefasStack.Screen name="TarefasHome" component={TarefasAbas} options={{ title: 'Agenda' }} />
      <TarefasStack.Screen name="Calendario" component={CalendarioScreen} options={{ title: 'Calendário' }} />
    </TarefasStack.Navigator>
  );
}

function RotinaNavigator() {
  const colors = useCores();
  const headerOptions = criarHeaderOptions(colors);
  return (
    <RotinaStack.Navigator screenOptions={{ ...headerOptions, animation: 'slide_from_right' }}>
      <RotinaStack.Screen name="RotinaHome" component={RotinaAbas} options={{ title: 'Rotina' }} />
      <RotinaStack.Screen name="Lugares" component={LugaresScreen} options={{ title: 'Seus lugares' }} />
    </RotinaStack.Navigator>
  );
}

function TreinoNavigator() {
  const colors = useCores();
  const headerOptions = criarHeaderOptions(colors);
  return (
    <TreinoStack.Navigator screenOptions={{ ...headerOptions, animation: 'slide_from_right' }}>
      <TreinoStack.Screen name="TreinoHome" component={TreinoScreen} options={{ title: 'Treino' }} />
      <TreinoStack.Screen
        name="BancoExercicios"
        component={BancoExerciciosScreen}
        options={{ title: 'Banco de exercícios' }}
      />
    </TreinoStack.Navigator>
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
        component={FinanceiroAbas}
        options={{ title: 'Financeiro' }}
      />
      <FinanceiroStack.Screen
        name="Patrimonio"
        component={PatrimonioScreen}
        options={{ title: 'Patrimônio' }}
      />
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
      <FinanceiroStack.Screen name="SemCategoria" component={SemCategoriaScreen} options={{ title: 'Sem categoria' }} />
      <FinanceiroStack.Screen name="ComprasFeitas" component={ComprasFeitasScreen} options={{ title: 'Compras feitas' }} />
      <FinanceiroStack.Screen name="Compra" component={CompraScreen} options={{ title: 'Compra' }} />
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
  // Agenda: calendário, tarefas e notas.
  Tarefas: ['calendar', 'calendar-outline'],
  // Rotina não é só academia (hábitos, contador): o halter saiu.
  Rotina: ['repeat', 'repeat-outline'],
  Financeiro: ['wallet', 'wallet-outline'],
  // O treino ganhou aba própria (2.61.0): aqui o halter diz certo.
  Treino: ['barbell', 'barbell-outline'],
};

// Tab bar em vez de stack puro: antes, ir de Tarefas a Financeiro exigia voltar
// pra Home. HIG e Material recomendam tab bar pra 3–5 destinos de topo.
function Abas({ navigation }: NativeStackScreenProps<RootStackParamList, 'Tabs'>) {
  // O Android desenha a barra de sistema (gestos ou 3 botões) por cima do app.
  // Sem somar esse inset, o tab bar fica embaixo dela e os toques se perdem.
  const insets = useSafeAreaInsets();
  const colors = useCores();
  const navTheme = criarNavTheme(colors);
  const headerOptions = criarHeaderOptions(colors);
  const estilosTab = criarEstilosTab(colors);

  // Notificação do banco que o leitor do celular mandou pro servidor com o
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

  // Tocar no widget da tela inicial abre a Agenda (pacedive://agenda).
  useEffect(() => {
    const abrir = (url: string | null) => {
      if (url?.startsWith('pacedive://agenda')) navigation.navigate('Tabs', { screen: 'Tarefas', params: { screen: 'TarefasHome' } });
    };
    Linking.getInitialURL().then(abrir).catch(() => {});
    const ouvinte = Linking.addEventListener('url', (e) => abrir(e.url));
    return () => ouvinte.remove();
  }, [navigation]);

  // Contador com chegada automática: o que o GPS viu (mesmo com o app
  // fechado) é aplicado aqui, em qualquer tela — chegou, salva e avisa.
  useEffect(() => {
    // Aplica o que o GPS já registrou (chegou: salva e avisa).
    const aplicar = () =>
      processarGps().then((r) => {
        if (!r) return;
        limparCache();
        if ('chegouEm' in r) {
          avisar(`Chegou em ${r.chegouEm} · ${formatarRelogio(r.ms)}`);
          avisarNaBarra('Rotina');
        } else if (r.pontos.length) avisar(`Ponto marcado: ${r.pontos.join(', ')}`);
      });
    // Lê a posição de agora e aplica (o registro também avisa `aplicar`).
    const verificar = () => conferirAgora().then(aplicar);
    verificar();
    // O último início do GPS derrubou o app: já foi desligado; o tempo segue.
    houveQuedaDoGps().then((caiu) => {
      if (caiu) avisar('A chegada automática falhou · o tempo continua e paro ao chegar com o app aberto');
    });
    // Sem internet, as telas mostram a última cópia guardada no aparelho
    // (data/guardado.ts) — e aqui avisa, pra ninguém achar que é o dado de agora.
    const tiraOffline = quandoFicarSemInternet((desde) => {
      const min = Math.round((Date.now() - desde) / 60000);
      const quando = min < 2 ? 'agora há pouco' : min < 60 ? `há ${min} min` : min < 60 * 24 ? `há ${Math.round(min / 60)} h` : `há ${Math.round(min / 1440)} dia(s)`;
      avisar(`Sem internet · mostrando o que estava salvo (${quando})`, 'offline');
    });
    const tira = quandoOGpsVir(aplicar);
    const app = AppState.addEventListener('change', (e) => e === 'active' && verificar());
    // Com o app aberto e uma chegada sendo vigiada: confere a cada 20 s.
    const relogio = setInterval(() => {
      if (AppState.currentState === 'active') vigiando().then((v) => { if (v) verificar(); });
    }, 20_000);
    return () => {
      clearInterval(relogio);
      tira();
      tiraOffline();
      app.remove();
    };
  }, []);

  return (
    <Tab.Navigator
        initialRouteName="Home"
        tabBar={(props) => (
          <BarraComTracinho ativa={props.state.routes[props.state.index].name} cor={colors.primary}>
            <BottomTabBar {...props} />
            <GotaNaBarra />
          </BarraComTracinho>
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
          // A tela troca na hora; quem anda é o tracinho laranja da barra (o
          // que o dono pediu). Deslizar/esmaecer a tela inteira fazia, no
          // Android, as sombras dos cartões virarem blocos cinza por um
          // instante ("tilt") — por isso saiu.
          animation: 'none',
          // Indicador ACIMA do ícone, não em volta: a pílula envolvendo o
          // ícone o cobria e ficava pesada.
          tabBarIcon: ({ color, size, focused }) => {
            const [active, inactive] = ICONS[route.name];
            return (
              <View style={estilosTab.item}>
                {/* O tracinho em si é UM só, desenhado pela barra, que desliza
                    até aqui (components/IndicadorDaAba.tsx). */}
                <LugarDoTracinho nome={route.name} />
                <Ionicons name={focused ? active : inactive} size={size - 2} color={color} />
              </View>
            );
          },
        })}
      >
        {/* Hoje no CENTRO: é a tela mais usada e fica no alcance do polegar */}
        <Tab.Screen name="Tarefas" component={TarefasNavigator} options={{ headerShown: false, title: 'Agenda' }} />
        <Tab.Screen name="Rotina" component={RotinaNavigator} options={{ headerShown: false }} />
        <Tab.Screen name="Home" component={HojeScreen} options={{ headerShown: false }} />
        <Tab.Screen name="Financeiro" component={FinanceiroNavigator} options={{ headerShown: false }} />
        <Tab.Screen name="Treino" component={TreinoNavigator} options={{ headerShown: false }} />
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
            ['LancamentoAutomatico', LancamentoAutomaticoScreen, 'Lançamento automático'],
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

const criarEstilosTab = (colors: Paleta) =>
  StyleSheet.create({
  item: { alignItems: 'center', gap: 5 },
});

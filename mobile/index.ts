import { registerRootComponent } from 'expo';

import App from './App';
import { definirTarefaDeChegada } from './src/data/localizacao';
import { iniciarRecuperacaoDoGps } from './src/data/medicaoAutomatica';
import { registrarWidget } from './src/widget/atualizarWidget';

// A tarefa do GPS do Contador precisa existir antes da primeira tela: quando
// o Android acorda o app só pra entregar posições, é ela que responde.
definirTarefaDeChegada();
// Antes de tudo: se o último início do GPS derrubou o app, desliga o que
// derrubou (a medição continua; a tela avisa).
iniciarRecuperacaoDoGps();

// O widget da tela inicial: o Android acorda o app (sem tela) pra redesenhar.
registrarWidget();

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

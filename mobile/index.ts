import { registerRootComponent } from 'expo';

import App from './App';
import { definirTarefaDeChegada } from './src/data/localizacao';

// A tarefa do GPS do Contador precisa existir antes da primeira tela: quando
// o Android acorda o app só pra entregar posições, é ela que responde.
definirTarefaDeChegada();

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

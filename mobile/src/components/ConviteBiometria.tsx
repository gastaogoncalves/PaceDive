import { useEffect } from 'react';

import {
  comoSeChama,
  definirBiometria,
  estadoBiometria,
  jaPerguntei,
  marcarQuePerguntei,
  pedirDigital,
} from '../lib/biometria';
import { Alerta as Alert } from './Dialogo';

/**
 * Convida a ligar o desbloqueio por digital, uma vez, logo depois de entrar.
 *
 * Antes isso vivia só como um interruptor dentro do Perfil — e ninguém liga um
 * recurso de segurança que precisa ser descoberto. Pior: ao ligar, ele salvava
 * calado, então parecia que nada tinha acontecido.
 *
 * Aqui o convite chega no único momento em que a pergunta faz sentido: você
 * acabou de digitar a senha, e a alternativa está fresca na cabeça. Pergunta
 * UMA vez; recusou, não insiste mais — quem quiser depois acha no Perfil.
 *
 * Não desenha nada: é comportamento, não tela.
 */
export function ConviteBiometria() {
  useEffect(() => {
    let cancelado = false;

    (async () => {
      const [estado, perguntado] = await Promise.all([estadoBiometria(), jaPerguntei()]);
      if (cancelado) return;

      // Não convida quem não pode aceitar: sem leitor, sem digital cadastrada
      // no sistema, ou já decidiu antes.
      if (estado.indisponivel || !estado.temHardware || !estado.cadastrada) return;
      if (estado.ativa || perguntado) return;

      const metodo = await comoSeChama();
      if (cancelado) return;

      Alert.alert(
        `Entrar com ${metodo}?`,
        `Da próxima vez que abrir o PaceDive, você desbloqueia com a ${metodo} ` +
          'em vez de digitar a senha. Dá pra mudar isso no Perfil quando quiser.',
        [
          {
            text: 'Agora não',
            style: 'cancel',
            onPress: () => {
              marcarQuePerguntei();
            },
          },
          {
            text: `Usar ${metodo}`,
            onPress: async () => {
              // Confirma o dedo na hora. Ligar sem testar deixaria você
              // descobrir que o leitor não funciona só no próximo boot — já
              // trancado do lado de fora.
              const r = await pedirDigital(`Confirme sua ${metodo} para ativar`);
              await marcarQuePerguntei();

              if (!r.ok) {
                if (!r.cancelado) {
                  Alert.alert(
                    'Não consegui confirmar',
                    `${r.erro}

A trava não foi ativada. Dá pra tentar de novo no Perfil.`,
                  );
                }
                return;
              }

              await definirBiometria(true);
              Alert.alert(
                'Pronto',
                `Da próxima vez, o PaceDive vai pedir sua ${metodo} para abrir.`,
              );
            },
          },
        ],
        { cancelable: false },
      );
    })();

    return () => {
      cancelado = true;
    };
  }, []);

  return null;
}

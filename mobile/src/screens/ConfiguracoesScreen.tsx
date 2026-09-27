import React, { useEffect, useState } from 'react';
import { Switch } from 'react-native';
import { SecurityLevel } from 'expo-local-authentication';
import { EditarValor, ListaDeAjustes, LinhaDeAjuste, Screen, SectionLabel, Txt, type CampoEdicao } from '../components';
import {
  comoSeChama,
  definirBiometria,
  estadoBiometria,
  pedirDigital,
  type EstadoBiometria,
} from '../lib/biometria';
import { trocarSenha } from '../data/api';
import { useCores } from '../theme';
import { Alerta as Alert } from '../components';

// Perfil → Configurações: o que protege a conta — digital e senha.
export function ConfiguracoesScreen() {
  const colors = useCores();

  // Estado da biometria: hardware, cadastro no sistema e preferência do app.
  const [bio, setBio] = useState<EstadoBiometria>({
    temHardware: false,
    cadastrada: false,
    ativa: false,
    indisponivel: false,
    nivel: SecurityLevel.NONE,
  });
  const [metodo, setMetodo] = useState('digital');

  useEffect(() => {
    estadoBiometria().then(setBio);
    comoSeChama().then(setMetodo);
  }, []);

  const [trocando, setTrocando] = useState<CampoEdicao[] | null>(null);

  const abrirTrocaDeSenha = () =>
    setTrocando([
      { chave: 'atual', rotulo: 'Senha atual', valor: '', tipo: 'senha' },
      { chave: 'nova', rotulo: 'Senha nova', valor: '', tipo: 'senha', placeholder: 'mínimo 8 caracteres' },
      { chave: 'confirma', rotulo: 'Repita a senha nova', valor: '', tipo: 'senha' },
    ]);

  async function salvarSenha(v: Record<string, string>) {
    // Confere a repetição AQUI, antes de mandar: errar a nova senha e só
    // descobrir no próximo login é o pior jeito de descobrir.
    if (v.nova !== v.confirma) throw new Error('As duas senhas novas não batem.');
    await trocarSenha(v.atual, v.nova);
    setTrocando(null);
    Alert.alert('Senha trocada', 'Os outros aparelhos foram desconectados.');
  }

  async function alternarBiometria() {
    const ligando = !bio.ativa;

    // Ao LIGAR, confirma o dedo na hora. Ligar sem testar deixaria você
    // descobrir que o leitor não funciona só no próximo boot — já trancado
    // para fora.
    if (ligando) {
      const r = await pedirDigital(`Confirme sua ${metodo} para ativar`);
      if (!r.ok) {
        if (!r.cancelado) {
          Alert.alert('Não consegui confirmar', `${r.erro}

A trava não foi ativada.`);
        }
        return;
      }
    }

    await definirBiometria(ligando);
    setBio((a) => ({ ...a, ativa: ligando }));

    // Confirma em palavras. Antes salvava calado, e ligar um recurso de
    // segurança sem retorno nenhum parece que não funcionou.
    Alert.alert(
      ligando ? 'Ativado' : 'Desativado',
      ligando
        ? `Da próxima vez, o PaceDive vai pedir sua ${metodo} para abrir.`
        : 'O app volta a abrir direto, sem pedir nada.',
    );
  }

  return (
    <Screen>
      <SectionLabel>Acesso</SectionLabel>
      <ListaDeAjustes>
        {bio.temHardware && bio.cadastrada && (
          <LinhaDeAjuste
            icone="finger-print-outline"
            titulo={`Desbloquear com ${metodo}`}
            legenda={bio.ativa ? `Pede sua ${metodo} ao abrir o app` : 'O app abre direto, sem pedir nada'}
            onPress={alternarBiometria}
            acessibilidade={{ role: 'switch', checked: bio.ativa }}
            direita={
              <Switch
                value={bio.ativa}
                onValueChange={alternarBiometria}
                trackColor={{ false: colors.surfaceHighest, true: colors.primaryContainer }}
                thumbColor={bio.ativa ? colors.primary : colors.outline}
              />
            }
          />
        )}
        {/* Quando não dá pra oferecer, DIZ o motivo. Sumir da tela é
            indistinguível de aparelho sem leitor. */}
        {!bio.indisponivel && bio.temHardware && !bio.cadastrada && (
          <LinhaDeAjuste
            icone="finger-print-outline"
            titulo="Desbloqueio por digital"
            legenda="Cadastre uma digital nos ajustes do Android para usar aqui"
          />
        )}
        <LinhaDeAjuste
          icone="key-outline"
          titulo="Trocar senha"
          legenda="Desconecta os outros aparelhos"
          onPress={abrirTrocaDeSenha}
        />
      </ListaDeAjustes>

      {!bio.temHardware && (
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          Este aparelho não tem leitor de digital.
        </Txt>
      )}

      <EditarValor titulo="Trocar senha" campos={trocando} onFechar={() => setTrocando(null)} onSalvar={salvarSenha} />
    </Screen>
  );
}

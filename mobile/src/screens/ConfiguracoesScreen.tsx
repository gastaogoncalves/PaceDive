import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Modal, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import { SecurityLevel } from 'expo-local-authentication';
import { EditarValor, ListaDeAjustes, LinhaDeAjuste, Screen, SectionLabel, Txt, type CampoEdicao } from '../components';
import {
  comoSeChama,
  definirBiometria,
  estadoBiometria,
  pedirDigital,
  type EstadoBiometria,
} from '../lib/biometria';
import { desconectarRelogios, excluirConta, gerarCodigoDoRelogio, getRelogios, trocarSenha } from '../data/api';
import { Button, avisar } from '../components';
import { radius, spacing, useCores } from '../theme';
import { Alerta as Alert } from '../components';
import { useAuth } from '../data/AuthContext';
import { abrirPermissaoDoLeitor, leitorExiste, leitorTemPermissao } from '../data/leitorBanco';

// Perfil → Configurações: o que protege a conta — digital e senha.
export function ConfiguracoesScreen() {
  const colors = useCores();
  const { profile, sair } = useAuth();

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

  // Leitor do Nubank: a permissão é ligada nos ajustes do Android, fora do
  // app — então confere de novo toda vez que o app volta pra frente.
  const [lendoBanco, setLendoBanco] = useState(leitorTemPermissao);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setLendoBanco(leitorTemPermissao());
    });
    return () => sub.remove();
  }, []);

  function explicarLeitor() {
    if (lendoBanco) {
      Alert.alert(
        'Lendo o Nubank',
        'Compra no cartão e Pix que chegam como notificação do Nubank viram lançamento no Financeiro na hora, mesmo com o app fechado. O que eu não souber ler aparece no Financeiro pra você me mostrar.\n\nPra desligar, tire o PaceDive de "Acesso a notificações".',
        [
          { text: 'Fechar', style: 'cancel' },
          { text: 'Abrir ajustes', onPress: abrirPermissaoDoLeitor },
        ],
      );
      return;
    }
    Alert.alert(
      'Ler as notificações do Nubank',
      'Na próxima tela, ligue o PaceDive em "Acesso a notificações". Ele só lê as do Nubank; as outras são ignoradas na hora, sem guardar nada.\n\nSe a opção estiver cinza ("configuração restrita"): Ajustes do Android → Aplicativos → PaceDive → ⋮ (canto de cima) → "Permitir configurações restritas", e tente de novo.',
      [
        { text: 'Agora não', style: 'cancel' },
        { text: 'Continuar', onPress: abrirPermissaoDoLeitor },
      ],
    );
  }

  // Relógio: quantos estão conectados (null = não deu pra saber) e o código
  // aberto na tela, quando houver. A seção aparece SEMPRE: escondida quando o
  // servidor falhava, ela sumiu calada e o dono não achou a opção.
  const [relogios, setRelogios] = useState<number | null>(null);
  const [codigo, setCodigo] = useState<{ codigo: string; expiraEm: string } | null>(null);
  const [agora, setAgora] = useState(Date.now());
  const contarRelogios = useCallback(() => {
    getRelogios()
      .then((r) => setRelogios(r.length))
      .catch(() => setRelogios(null));
  }, []);
  useEffect(contarRelogios, [contarRelogios]);

  // Enquanto o código está na tela: relógio de segundos pro "vale por mais
  // 4:32", e a contagem de relógios se atualiza sozinha quando o pareamento
  // acontece do outro lado.
  useEffect(() => {
    if (!codigo) return;
    const t = setInterval(() => setAgora(Date.now()), 1000);
    const c = setInterval(contarRelogios, 3000);
    return () => {
      clearInterval(t);
      clearInterval(c);
    };
  }, [codigo, contarRelogios]);

  // Pareou do outro lado (subiu a contagem com o código na tela): fecha e avisa.
  const [antes, setAntes] = useState(0);
  useEffect(() => {
    if (codigo && relogios !== null && relogios > antes) {
      setCodigo(null);
      avisar('Relógio conectado');
    }
  }, [codigo, relogios, antes]);

  async function conectarRelogio() {
    try {
      setAntes(relogios ?? 0);
      setCodigo(await gerarCodigoDoRelogio());
      setAgora(Date.now());
    } catch (e) {
      Alert.alert('Não consegui gerar o código', e instanceof Error ? e.message : 'Tente de novo.');
    }
  }

  function desconectar() {
    Alert.alert('Desconectar relógio?', 'O relógio sai da sua conta e precisa ser pareado de novo.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Desconectar',
        style: 'destructive',
        onPress: async () => {
          await desconectarRelogios().catch(() => {});
          contarRelogios();
        },
      },
    ]);
  }

  const restante = codigo ? Math.max(0, Math.round((Date.parse(codigo.expiraEm) - agora) / 1000)) : 0;

  const abrirTrocaDeSenha = () =>
    setTrocando([
      { chave: 'atual', rotulo: 'Senha atual', valor: '', tipo: 'senha' },
      {
        chave: 'nova',
        rotulo: 'Senha nova',
        valor: '',
        tipo: 'senha',
        placeholder: 'mínimo 8 caracteres',
        forca: true,
        nomeDoPerfil: profile?.name,
      },
      { chave: 'confirma', rotulo: 'Repita a senha nova', valor: '', tipo: 'senha' },
    ]);

  async function salvarSenha(v: Record<string, string>) {
    // Confere a repetição AQUI, antes de mandar: errar a nova senha e só
    // descobrir no próximo login é o pior jeito de descobrir.
    if (v.nova !== v.confirma) throw new Error('As duas senhas novas não batem.');
    await trocarSenha(v.atual, v.nova);
    setTrocando(null);
    avisar('Senha trocada · outros aparelhos saíram');
  }

  // Duas perguntas antes de apagar: a primeira diz o que some, a segunda
  // confirma. Apagar a conta é a única ação do app que não tem desfazer.
  function pedirExclusao() {
    Alert.alert(
      'Excluir conta',
      `O perfil "${profile?.name ?? ''}" e tudo dele (tarefas, finanças, treinos, notas, medições, amigos e mensagens) serão apagados do servidor. Não dá pra recuperar depois.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Continuar',
          style: 'destructive',
          onPress: () =>
            Alert.alert('Tem certeza?', 'Essa é a última confirmação.', [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Excluir tudo', style: 'destructive', onPress: () => void confirmarExclusao() },
            ]),
        },
      ],
    );
  }

  async function confirmarExclusao() {
    try {
      await excluirConta();
      await sair();
    } catch (e) {
      Alert.alert('Não consegui excluir', e instanceof Error ? e.message : 'Tente de novo.');
    }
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
        {/* Quando não dá pra oferecer, a linha fica (sumir parece que não
            existe) e o motivo aparece AO TOCAR — sem texto explicativo
            poluindo a tela (pedido do dono). */}
        {!bio.indisponivel && bio.temHardware && !bio.cadastrada && (
          <LinhaDeAjuste
            icone="finger-print-outline"
            titulo="Desbloqueio por digital"
            detalhe="Indisponível"
            onPress={() =>
              Alert.alert('Nenhuma digital cadastrada', 'Cadastre uma digital nos ajustes do Android e volte aqui pra ligar.')
            }
          />
        )}
        <LinhaDeAjuste
          icone="key-outline"
          titulo="Trocar senha"
          onPress={abrirTrocaDeSenha}
        />
      </ListaDeAjustes>


      {/* Aparece SEMPRE (lição do relógio): quando não dá, diz o porquê. */}
      <SectionLabel>Nubank</SectionLabel>
      <ListaDeAjustes>
        {Platform.OS !== 'android' ? (
          <LinhaDeAjuste
            icone="notifications-outline"
            titulo="Ler notificações do Nubank"
            detalhe="Indisponível"
            onPress={() => Alert.alert('Só no Android', 'O iPhone não deixa um app ler as notificações de outro.')}
          />
        ) : !leitorExiste ? (
          <LinhaDeAjuste
            icone="notifications-outline"
            titulo="Ler notificações do Nubank"
            detalhe="Indisponível"
            onPress={() =>
              Alert.alert('Precisa do app novo', 'Esta versão do app ainda não tem o leitor de notificações. Atualize o app pra usar.')
            }
          />
        ) : (
          <LinhaDeAjuste
            icone="notifications-outline"
            titulo="Ler notificações do Nubank"
            detalhe={lendoBanco ? 'Ligado' : 'Desligado'}
            onPress={explicarLeitor}
          />
        )}
      </ListaDeAjustes>

      <SectionLabel>Relógio</SectionLabel>
      <ListaDeAjustes>
        <LinhaDeAjuste
          icone="watch-outline"
          titulo="Conectar relógio"
          onPress={conectarRelogio}
        />
        {relogios !== null && relogios > 0 && (
          <LinhaDeAjuste
            icone="close-circle-outline"
            titulo={relogios === 1 ? '1 relógio conectado' : `${relogios} relógios conectados`}
            onPress={desconectar}
            perigo
          />
        )}
      </ListaDeAjustes>

      <SectionLabel>Conta</SectionLabel>
      <ListaDeAjustes>
        <LinhaDeAjuste icone="trash-outline" titulo="Excluir conta" onPress={pedirExclusao} perigo />
      </ListaDeAjustes>

      {/* O código grande, com quanto tempo ainda vale. Some sozinho quando o
          relógio parear (a contagem de conectados sobe). */}
      <Modal visible={codigo !== null} transparent animationType="fade" onRequestClose={() => setCodigo(null)}>
        <Pressable style={[styles.veu, { backgroundColor: colors.scrim }]} onPress={() => setCodigo(null)} />
        <View style={[styles.folha, { backgroundColor: colors.surfaceHighest }]}>
          <Txt variant="title" center>
            Código do relógio
          </Txt>
          <Txt variant="callout" center color={colors.onSurfaceVariant}>
            No relógio, abra o PaceDive e digite:
          </Txt>
          <Txt variant="cronometro" center accessibilityLabel={`Código ${codigo?.codigo.split('').join(' ')}`}>
            {codigo ? `${codigo.codigo.slice(0, 3)} ${codigo.codigo.slice(3)}` : ''}
          </Txt>
          <Txt variant="caption" center color={restante > 0 ? colors.onSurfaceMuted : colors.danger}>
            {restante > 0
              ? `Vale por mais ${Math.floor(restante / 60)}:${String(restante % 60).padStart(2, '0')} · uma vez só`
              : 'Venceu — gere outro'}
          </Txt>
          <Button
            label={restante > 0 ? 'Fechar' : 'Gerar outro'}
            variant={restante > 0 ? 'secondary' : 'primary'}
            full
            onPress={restante > 0 ? () => setCodigo(null) : conectarRelogio}
          />
        </View>
      </Modal>

      <EditarValor titulo="Trocar senha" campos={trocando} onFechar={() => setTrocando(null)} onSalvar={salvarSenha} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  veu: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  folha: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    top: '28%',
    borderRadius: radius.xxl,
    padding: spacing.xl,
    gap: spacing.md,
  },
});

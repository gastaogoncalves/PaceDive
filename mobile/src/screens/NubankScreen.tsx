import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  Alerta as Alert,
  Banner,
  Card,
  EmptyState,
  ListaDeAjustes,
  LinhaDeAjuste,
  Loading,
  Screen,
  SectionLabel,
  Txt,
  avisar,
} from '../components';
import { useResource } from '../data/useResource';
import { notificacoesRecebidas, type NotificacaoRecebida } from '../data/api';
import {
  abrirPermissaoDoLeitor,
  leitorTemPermissao,
  pendentesDoLeitor,
  quandoChegarDoBanco,
  sessaoDoLeitor,
} from '../data/leitorBanco';
import { tokenAtual } from '../data/session';
import { spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Perfil → Configurações → Nubank (pedido do dono: "como eu sei se o app tá
// lendo o Nubank?"). Mostra as três pontas do caminho de uma notificação:
// a permissão do Android, o que está parado no celular esperando ir pro
// servidor, e o que o servidor fez com cada uma (lançou, ignorou, não
// entendeu). Assim dá pra ver onde ela parou.

const ROTULO: Record<NotificacaoRecebida['status'], string> = {
  lancada: 'Lançada',
  ignorada: 'Ignorada',
  nao_lida: 'Não entendi',
  descartada: 'Descartada',
};

function quandoFoi(iso: string): string {
  const d = new Date(iso);
  const hoje = new Date();
  const hora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (d.toDateString() === hoje.toDateString()) return `hoje ${hora}`;
  const ontem = new Date(hoje);
  ontem.setDate(hoje.getDate() - 1);
  if (d.toDateString() === ontem.toDateString()) return `ontem ${hora}`;
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${hora}`;
}

export function NubankScreen() {
  const colors = useCores();
  const s = useMemo(() => criarEstilos(colors), [colors]);
  const { data, loading, refreshing, error, clearError, reload } = useResource<NotificacaoRecebida[]>(
    notificacoesRecebidas,
    [],
  );
  const [ligado, setLigado] = useState(leitorTemPermissao);
  const [naFila, setNaFila] = useState(pendentesDoLeitor);

  const conferir = useCallback(() => {
    setLigado(leitorTemPermissao());
    setNaFila(pendentesDoLeitor());
  }, []);

  // A permissão muda fora do app; a fila esvazia sozinha. Confere ao voltar
  // pra tela, ao voltar pro app e quando uma notificação chega no servidor.
  useFocusEffect(conferir);
  useEffect(() => {
    const app = AppState.addEventListener('change', (e) => e === 'active' && conferir());
    const banco = quandoChegarDoBanco(() => {
      conferir();
      reload();
    });
    return () => {
      app.remove();
      banco();
    };
  }, [conferir, reload]);

  function explicarPermissao() {
    if (ligado) {
      Alert.alert(
        'Lendo o Nubank',
        'Compra no cartão e Pix que chegam como notificação do Nubank viram lançamento no Financeiro na hora, mesmo com o app fechado.\n\nPra desligar, tire o PaceDive de "Acesso a notificações".',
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

  function enviarAgora() {
    if (naFila === 0) {
      Alert.alert('Nada parado', 'Toda notificação que o leitor pegou já chegou no servidor.');
      return;
    }
    sessaoDoLeitor(tokenAtual());
    avisar('Enviando o que estava parado');
    setTimeout(() => {
      conferir();
      reload();
    }, 2500);
  }

  if (loading) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  return (
    <Screen onRefresh={() => (conferir(), reload())} refreshing={refreshing}>
      {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

      <ListaDeAjustes>
        <LinhaDeAjuste
          icone="notifications-outline"
          titulo="Acesso a notificações"
          detalhe={ligado ? 'Ligado' : 'Desligado'}
          onPress={explicarPermissao}
        />
        <LinhaDeAjuste
          icone="time-outline"
          titulo="Esperando envio"
          detalhe={String(naFila)}
          onPress={enviarAgora}
        />
      </ListaDeAjustes>

      <SectionLabel>Últimas que chegaram</SectionLabel>
      {data.length === 0 ? (
        <Card>
          <EmptyState icon="notifications-off-outline" title="Nenhuma notificação do Nubank chegou" />
        </Card>
      ) : (
        <Card padded={false}>
          {data.map((n, i) => (
            <View key={n.id} style={[s.linha, i > 0 && s.divisor]}>
              <View style={s.flex}>
                <Txt variant="bodyMedium" numberOfLines={1}>
                  {n.titulo || 'Sem título'}
                </Txt>
                {!!n.texto && (
                  <Txt variant="caption" color={colors.onSurfaceVariant} numberOfLines={3}>
                    {n.texto}
                  </Txt>
                )}
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  {quandoFoi(n.quando)}
                </Txt>
              </View>
              <Txt
                variant="caption"
                color={
                  n.status === 'lancada' ? colors.success : n.status === 'nao_lida' ? colors.danger : colors.onSurfaceMuted
                }
              >
                {ROTULO[n.status] ?? n.status}
              </Txt>
            </View>
          ))}
        </Card>
      )}
      <View style={{ height: spacing.xl }} />
    </Screen>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    flex: { flex: 1, gap: 2 },
    linha: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    divisor: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
  });

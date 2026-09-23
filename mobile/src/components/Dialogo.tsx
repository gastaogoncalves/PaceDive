import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { Button } from './Button';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Diálogo próprio, no lugar do Alert do sistema.
//
// O Alert nativo ignora o design do app inteiro: fonte do sistema, cantos do
// sistema, azul do sistema. Num app que cuidou de paleta, tipografia e
// contraste, ele aparece como se fosse de outro programa.
//
// A API imperativa é de propósito. Diálogo nasce no meio de uma ação — salvar,
// apagar, confirmar — e transformar cada uma dessas ações em estado de tela
// espalharia `useState` por toda parte só pra fazer uma pergunta. Aqui a
// chamada devolve uma promessa e o código segue lendo de cima pra baixo.

export type EstiloDeAcao = 'normal' | 'destrutiva' | 'cancelar';

export interface AcaoDialogo {
  texto: string;
  estilo?: EstiloDeAcao;
}

interface Pedido {
  titulo: string;
  mensagem?: string;
  icone?: keyof typeof Ionicons.glyphMap;
  acoes: AcaoDialogo[];
  resolver: (indice: number) => void;
}

// Ponte entre o mundo imperativo e o componente montado na raiz.
let mostrarPedido: ((p: Pedido) => void) | null = null;

export const dialogo = {
  /** Aviso com um botão só. Resolve quando a pessoa fecha. */
  async aviso(titulo: string, mensagem?: string, icone?: keyof typeof Ionicons.glyphMap): Promise<void> {
    await dialogo.perguntar(titulo, mensagem, [{ texto: 'Entendi' }], icone);
  },

  /**
   * Pergunta com várias opções. Devolve o ÍNDICE da escolhida, ou -1 se a
   * pessoa fechou por fora — quem chama decide o que fazer com isso, em vez de
   * receber um silêncio ambíguo.
   */
  perguntar(
    titulo: string,
    mensagem: string | undefined,
    acoes: AcaoDialogo[],
    icone?: keyof typeof Ionicons.glyphMap,
  ): Promise<number> {
    return new Promise((resolve) => {
      if (!mostrarPedido) {
        // Sem a raiz montada não há como perguntar; não travar é melhor que
        // deixar a promessa pendurada pra sempre.
        resolve(-1);
        return;
      }
      mostrarPedido({ titulo, mensagem, icone, acoes, resolver: resolve });
    });
  },

  /** Atalho pro caso mais comum: confirmar ou desistir. */
  async confirmar(
    titulo: string,
    mensagem?: string,
    textoConfirmar = 'Confirmar',
    destrutiva = false,
  ): Promise<boolean> {
    const escolha = await dialogo.perguntar(titulo, mensagem, [
      { texto: textoConfirmar, estilo: destrutiva ? 'destrutiva' : 'normal' },
      { texto: 'Cancelar', estilo: 'cancelar' },
    ]);
    return escolha === 0;
  },
};

/** Monte uma vez, na raiz do app. Não desenha nada até alguém perguntar. */
export function Dialogos() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [pedido, setPedido] = useState<Pedido | null>(null);

  useEffect(() => {
    mostrarPedido = (p) => setPedido(p);
    return () => {
      mostrarPedido = null;
    };
  }, []);

  function responder(indice: number) {
    const atual = pedido;
    setPedido(null);
    atual?.resolver(indice);
  }

  if (!pedido) return null;

  // Uma ação só fica em linha cheia; duas ou mais empilham, pra o texto do
  // botão nunca ser cortado — "Mudar o passado também" não cabe em meia tela.
  const emColuna = pedido.acoes.length > 2 || pedido.acoes.some((a) => a.texto.length > 14);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => responder(-1)}>
      <Pressable
        style={styles.fundo}
        onPress={() => responder(-1)}
        accessibilityLabel="Fechar"
        accessibilityRole="button"
      >
        {/* Pressable interno segura o toque: tocar no cartão não fecha. */}
        <Pressable style={styles.cartao} onPress={(e) => e.stopPropagation()}>
          {pedido.icone && (
            <View style={styles.icone}>
              <Ionicons name={pedido.icone} size={26} color={colors.primary} />
            </View>
          )}

          <Txt variant="heading" center>
            {pedido.titulo}
          </Txt>

          {pedido.mensagem && (
            <Txt variant="callout" color={colors.onSurfaceVariant} center style={styles.mensagem}>
              {pedido.mensagem}
            </Txt>
          )}

          <View style={[styles.acoes, emColuna && styles.acoesColuna]}>
            {pedido.acoes.map((a, i) => (
              <Button
                key={a.texto}
                label={a.texto}
                full={emColuna}
                variant={
                  a.estilo === 'destrutiva' ? 'danger' : a.estilo === 'cancelar' ? 'secondary' : 'primary'
                }
                onPress={() => responder(i)}
                style={emColuna ? undefined : styles.flex}
              />
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    fundo: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.6)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    cartao: {
      width: '100%',
      maxWidth: 420,
      backgroundColor: colors.surfaceHigh,
      borderRadius: radius.xl,
      padding: spacing.xl,
      gap: spacing.sm,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.outlineVariant,
    },
    icone: {
      alignSelf: 'center',
      width: 52,
      height: 52,
      borderRadius: radius.pill,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.xs,
    },
    mensagem: { marginTop: spacing.xs },
    acoes: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
    acoesColuna: { flexDirection: 'column', gap: spacing.sm },
    flex: { flex: 1 },
  });

/**
 * Mesma assinatura do `Alert` do React Native, desenhando o diálogo do app.
 *
 * Existe pra a troca ser um import, e não 52 reescritas espalhadas por 18
 * arquivos — cada uma com callback próprio e uma chance própria de eu errar.
 * O formato dos botões (`text`, `onPress`, `style`) é o mesmo, então o código
 * que já existia continua legível pra quem conhece o Alert.
 */
export const Alerta = {
  alert(
    titulo: string,
    mensagem?: string,
    botoes?: Array<{ text: string; onPress?: () => void; style?: 'default' | 'cancel' | 'destructive' }>,
    opcoes?: { cancelable?: boolean; onDismiss?: () => void },
  ) {
    const lista = botoes?.length ? botoes : [{ text: 'Entendi' }];

    dialogo
      .perguntar(
        titulo,
        mensagem,
        lista.map((b) => ({
          texto: b.text,
          estilo:
            b.style === 'destructive' ? ('destrutiva' as const)
            : b.style === 'cancel' ? ('cancelar' as const)
            : ('normal' as const),
        })),
      )
      .then((indice) => {
        // -1 = fechou por fora. Respeita o onDismiss de quem passou um.
        if (indice < 0) {
          opcoes?.onDismiss?.();
          return;
        }
        lista[indice]?.onPress?.();
      });
  },
};

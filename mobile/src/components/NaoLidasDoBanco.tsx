import { nomeDoBanco } from '../lib/bancos';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card } from './Card';
import { Txt } from './Txt';
import { descartarNotificacao, notificacoesNaoLidas, type NotificacaoNaoLida } from '../data/api';
import { quandoChegarDoBanco } from '../data/leitorBanco';
import { radius, spacing, touch, useCores } from '../theme';
import { MASCARA, valoresOcultos } from '../lib/privacidade';
import type { Paleta } from '../theme/paletas';

// No topo do Financeiro: as notificações do banco que o PaceDive recebeu e
// NÃO soube ler (pedido do dono: "fala qual mensagem não consegui ler, pra
// gente classificar depois"). Mostra o texto inteiro, do jeito que veio — é
// ele que vira regra nova. Sem nenhuma, não aparece nada.
export function NaoLidasDoBanco() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [lista, setLista] = useState<NotificacaoNaoLida[]>([]);

  const buscar = useCallback(() => {
    notificacoesNaoLidas()
      .then(setLista)
      // Sem a tabela no servidor (503) ou sem internet: só não mostra.
      .catch(() => setLista([]));
  }, []);

  useEffect(() => {
    buscar();
    return quandoChegarDoBanco(buscar);
  }, [buscar]);

  if (lista.length === 0) return null;
  // Um banco só na lista: o nome dele; mais de um: "Banco".
  const banco = lista.every((n) => n.app === lista[0].app) ? nomeDoBanco(lista[0].app) : 'Banco';

  async function descartar(id: number) {
    setLista((l) => l.filter((n) => n.id !== id));
    await descartarNotificacao(id).catch(buscar);
  }

  return (
    <Card>
      <View style={styles.cabeca}>
        <Ionicons name="help-circle-outline" size={18} color={colors.onSurfaceVariant} />
        <Txt variant="subheading" style={styles.flex}>
          {`${banco}: não consegui ler ${lista.length === 1 ? '1 mensagem' : `${lista.length} mensagens`}`}
        </Txt>
      </View>
      {lista.map((n) => (
        <View key={n.id} style={styles.item}>
          <View style={styles.flex}>
            <Txt variant="callout" color={colors.onSurfaceMuted}>
              {quando(n.quando)}
            </Txt>
            {!!n.titulo && <Txt variant="body">{ocultar(n.titulo)}</Txt>}
            {!!n.texto && (
              <Txt variant="callout" color={colors.onSurfaceVariant}>
                {ocultar(n.texto)}
              </Txt>
            )}
          </View>
          <Pressable
            onPress={() => descartar(n.id)}
            hitSlop={8}
            style={styles.fechar}
            accessibilityRole="button"
            accessibilityLabel="Tirar da lista"
          >
            <Ionicons name="close" size={20} color={colors.onSurfaceVariant} />
          </Pressable>
        </View>
      ))}
    </Card>
  );
}

/** Com o olho fechado, o valor dentro do texto do banco também some. */
function ocultar(texto: string): string {
  return valoresOcultos() ? texto.replace(/R\$\s*[\d.,]+/g, `R$ ${MASCARA}`) : texto;
}

function quando(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} às ${hh}:${mi}`;
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    cabeca: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
    flex: { flex: 1 },
    item: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.outlineVariant,
    },
    fechar: {
      width: touch.min,
      height: touch.min,
      marginTop: -spacing.sm,
      marginRight: -spacing.sm,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.pill,
    },
  });

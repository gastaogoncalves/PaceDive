import React, { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Txt } from './Txt';
import { Input } from './Input';
import { Button } from './Button';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { useAlturaTeclado } from '../lib/useTeclado';

export interface CampoEdicao {
  chave: string;
  rotulo: string;
  valor: string;
  tipo?: 'texto' | 'dinheiro' | 'senha';
  placeholder?: string;
}

interface Props {
  titulo: string;
  campos: CampoEdicao[] | null;
  onFechar: () => void;
  onSalvar: (valores: Record<string, string>) => Promise<void>;
}

/** "1.234,56" e "1234.56" viram 1234.56 */
export const paraNumero = (s: string) => parseFloat(s.replace(/\./g, '').replace(',', '.'));

// Folha genérica de edição. Gasto, entrada e investimento têm campos
// diferentes, mas o fluxo é o mesmo — um só componente evita três telas
// quase iguais que saem de sincronia com o tempo.
export function EditarValor({ titulo, campos, onFechar, onSalvar }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const teclado = useAlturaTeclado();
  const [valores, setValores] = useState<Record<string, string>>(
    () => Object.fromEntries((campos ?? []).map((c) => [c.chave, c.valor])),
  );
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    for (const c of campos ?? []) {
      const v = valores[c.chave]?.trim() ?? '';
      if (c.tipo === 'dinheiro') {
        const n = paraNumero(v);
        if (!Number.isFinite(n) || n < 0) {
          Alert.alert('Valor inválido', `${c.rotulo}: informe um número.`);
          return;
        }
      } else if (!v) {
        Alert.alert('Campo vazio', `${c.rotulo} não pode ficar em branco.`);
        return;
      }
    }

    setSalvando(true);
    try {
      await onSalvar(valores);
      onFechar();
    } catch (e) {
      Alert.alert('Não consegui salvar', e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal visible={!!campos} transparent animationType="slide" onRequestClose={onFechar}>
      <Pressable style={styles.backdrop} onPress={onFechar} accessibilityLabel="Fechar" />
      <View style={[styles.sheet, { paddingBottom: teclado + spacing.xxl }]}>
        <View style={styles.grabber} />
        <Txt variant="title">{titulo}</Txt>

        {(campos ?? []).map((c) => (
          <Input
            key={c.chave}
            label={c.rotulo}
            placeholder={c.placeholder}
            value={valores[c.chave] ?? ''}
            onChangeText={(t) => setValores((v) => ({ ...v, [c.chave]: t }))}
            keyboardType={c.tipo === 'dinheiro' ? 'decimal-pad' : 'default'}
            // Campo de senha esconde o texto e, no Android, desliga a
            // sugestão do teclado — senão a senha entra no dicionário do
            // aparelho e reaparece como sugestão em qualquer outro campo.
            secureTextEntry={c.tipo === 'senha'}
            autoCapitalize={c.tipo === 'senha' ? 'none' : 'sentences'}
            autoCorrect={c.tipo !== 'senha'}
          />
        ))}

        <View style={styles.acoes}>
          <Button label="Cancelar" variant="secondary" onPress={onFechar} style={styles.flex} />
          <Button label="Salvar" loading={salvando} onPress={salvar} style={styles.flex} />
        </View>
      </View>
    </Modal>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    backgroundColor: colors.surfaceHighest,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    padding: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.outline, alignSelf: 'center' },
  acoes: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
});

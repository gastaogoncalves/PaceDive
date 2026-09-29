import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Txt } from './Txt';
import { Input } from './Input';
import { ForcaDaSenha } from './ForcaDaSenha';
import { Button } from './Button';
import { Chip } from './Chip';
import { radius, spacing, useCores } from '../theme';
import { comAlfa } from '../theme/tonal';
import type { Paleta } from '../theme/paletas';
import { useAlturaTeclado } from '../lib/useTeclado';
import { Alerta as Alert } from './Dialogo';
import { Ionicons } from '@expo/vector-icons';
import { explicarProblema, problemaDaSenha } from '../lib/senha';

export interface CampoEdicao {
  chave: string;
  rotulo: string;
  valor: string;
  tipo?: 'texto' | 'dinheiro' | 'senha' | 'data';
  /** Senha NOVA: mostra a força embaixo do campo e confere as regras antes de mandar. */
  forca?: boolean;
  /** Com `forca`: o nome do perfil (a senha não pode contê-lo). */
  nomeDoPerfil?: string | null;
  placeholder?: string;
  /** Escolha entre poucas opções (fixo/variável): vira chips, não campo de texto. */
  opcoes?: { valor: string; rotulo: string }[];
  /** Pode ficar em branco. Sem isto, todo campo é obrigatório. */
  opcional?: boolean;
}

interface Props {
  titulo: string;
  campos: CampoEdicao[] | null;
  onFechar: () => void;
  onSalvar: (valores: Record<string, string>) => Promise<void>;
  /**
   * Quando existe, a folha ganha um botão de excluir.
   *
   * Fica AQUI, e não em cada tela, porque editar e excluir são a mesma
   * intenção ("esse lançamento está errado") e separá-los em lugares
   * diferentes foi o que deixou investimento sem como apagar: dava pra editar,
   * mas não pra remover o que já tinha sido resgatado.
   */
  onExcluir?: () => Promise<void>;
  rotuloExcluir?: string;
}

// Reexporta pra não quebrar quem já importava daqui. A lógica mudou de casa
// porque ela é regra de leitura de dinheiro, não detalhe desta folha — e
// porque a versão antiga, que morava aqui, lia "155.69" como 15569.
import { paraNumero } from '../lib/numero';
export { paraNumero } from '../lib/numero';

// Folha genérica de edição. Gasto, entrada e investimento têm campos
// diferentes, mas o fluxo é o mesmo — um só componente evita três telas
// quase iguais que saem de sincronia com o tempo.
export function EditarValor({ titulo, campos, onFechar, onSalvar, onExcluir, rotuloExcluir }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const teclado = useAlturaTeclado();
  const [valores, setValores] = useState<Record<string, string>>(
    () => Object.fromEntries((campos ?? []).map((c) => [c.chave, c.valor])),
  );
  const [salvando, setSalvando] = useState(false);
  // O que deu errado aparece DENTRO da folha, perto do botão — não numa
  // caixa por cima que some com o que você digitou.
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    setErro(null);
    for (const c of campos ?? []) {
      const v = valores[c.chave]?.trim() ?? '';
      if (c.tipo === 'dinheiro') {
        const n = paraNumero(v);
        if (!Number.isFinite(n) || n < 0) return setErro(`${c.rotulo}: informe um número.`);
      } else if (!v && !c.opcional) {
        return setErro(`${c.rotulo} não pode ficar em branco.`);
      }
      if (c.forca) {
        const p = problemaDaSenha(valores[c.chave] ?? '', c.nomeDoPerfil);
        if (p) return setErro(explicarProblema(p, c.nomeDoPerfil));
      }
    }

    setSalvando(true);
    try {
      await onSalvar(valores);
      onFechar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui salvar. Tente de novo.');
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

        {(campos ?? []).map((c, i) =>
          c.opcoes ? (
            <View key={c.chave} style={styles.opcoes}>
              <Txt variant="caption" color={colors.onSurfaceVariant}>
                {c.rotulo}
              </Txt>
              <View style={styles.chips}>
                {c.opcoes.map((o) => (
                  <Chip
                    key={o.valor}
                    label={o.rotulo}
                    selected={valores[c.chave] === o.valor}
                    onPress={() => setValores((v) => ({ ...v, [c.chave]: o.valor }))}
                  />
                ))}
              </View>
            </View>
          ) : (
          <View key={c.chave}>
          <Input
            // Folha de um campo só (o nome, no Perfil): o teclado já abre.
            autoFocus={i === 0 && (campos ?? []).length === 1}
            label={c.rotulo}
            placeholder={c.placeholder}
            value={valores[c.chave] ?? ''}
            onChangeText={(t) => {
              setValores((v) => ({ ...v, [c.chave]: t }));
              if (erro) setErro(null);
            }}
            keyboardType={
              c.tipo === 'dinheiro' ? 'decimal-pad' : c.tipo === 'data' ? 'numbers-and-punctuation' : 'default'
            }
            // Campo de senha esconde o texto e, no Android, desliga a
            // sugestão do teclado — senão a senha entra no dicionário do
            // aparelho e reaparece como sugestão em qualquer outro campo.
            secureTextEntry={c.tipo === 'senha'}
            autoCapitalize={c.tipo === 'senha' ? 'none' : 'sentences'}
            autoCorrect={c.tipo !== 'senha'}
          />
          {c.forca && <ForcaDaSenha senha={valores[c.chave] ?? ''} nome={c.nomeDoPerfil} />}
          </View>
          ),
        )}

        {erro && (
          <View style={styles.erro} accessibilityRole="alert" accessibilityLiveRegion="polite">
            <Ionicons name="alert-circle" size={18} color={colors.danger} />
            <Txt variant="callout" color={colors.onSurface} style={styles.flex}>
              {erro}
            </Txt>
          </View>
        )}

        <View style={styles.acoes}>
          <Button label="Cancelar" variant="secondary" onPress={onFechar} style={styles.flex} />
          <Button label="Salvar" loading={salvando} onPress={salvar} style={styles.flex} />
        </View>

        {onExcluir && (
          <Button
            label={rotuloExcluir ?? 'Excluir'}
            icon="trash-outline"
            variant="danger"
            full
            onPress={() => {
              Alert.alert('Excluir', 'Isso não tem como desfazer.', [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: 'Excluir',
                  style: 'destructive',
                  onPress: async () => {
                    setSalvando(true);
                    try {
                      await onExcluir();
                      onFechar();
                    } catch (e) {
                      setErro(e instanceof Error ? e.message : 'Não consegui excluir. Tente de novo.');
                    } finally {
                      setSalvando(false);
                    }
                  },
                },
              ]);
            }}
          />
        )}
      </View>
    </Modal>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: colors.scrim },
  // Fundo levemente avermelhado + borda à esquerda: lê como erro sem gritar.
  erro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderLeftWidth: 3,
    borderLeftColor: colors.danger,
    backgroundColor: comAlfa(colors.danger, 0.08),
  },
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
  opcoes: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});

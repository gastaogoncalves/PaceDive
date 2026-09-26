import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { Input } from './Input';
import { Button } from './Button';
import { radius, spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { useAlturaTeclado } from '../lib/useTeclado';
import { buscarCidades } from '../data/api';
import type { Cidade } from '../data/types';

interface Props {
  visivel: boolean;
  /** Por que está perguntando — aparece embaixo do título. */
  motivo?: string;
  onFechar: () => void;
  onEscolher: (cidade: Cidade) => Promise<void>;
}

// Folha de escolher a cidade: digita o nome, toca no resultado.
//
// Cidade, e não só estado: boa parte dos feriados é da prefeitura
// (aniversário da cidade, padroeiro, Corpus Christi), e são esses que pegam
// de surpresa. O estado sai junto, do código da cidade.
export function EscolherLocal({ visivel, motivo, onFechar, onEscolher }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const teclado = useAlturaTeclado();
  const [texto, setTexto] = useState('');
  const [achadas, setAchadas] = useState<Cidade[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [salvando, setSalvando] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!visivel) {
      setTexto('');
      setAchadas([]);
      setErro(null);
    }
  }, [visivel]);

  // Busca 300 ms depois da última tecla: uma por palavra, não uma por letra.
  useEffect(() => {
    const q = texto.trim();
    if (q.length < 2) {
      setAchadas([]);
      return;
    }
    let valendo = true;
    const t = setTimeout(async () => {
      setBuscando(true);
      try {
        const r = await buscarCidades(q);
        if (valendo) {
          setAchadas(r);
          setErro(null);
        }
      } catch (e) {
        if (valendo) setErro(e instanceof Error ? e.message : 'Não consegui buscar.');
      } finally {
        if (valendo) setBuscando(false);
      }
    }, 300);
    return () => {
      valendo = false;
      clearTimeout(t);
    };
  }, [texto]);

  async function escolher(c: Cidade) {
    setSalvando(c.ibge);
    try {
      await onEscolher(c);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui salvar.');
    } finally {
      setSalvando(null);
    }
  }

  const semResultado = texto.trim().length >= 2 && !buscando && achadas.length === 0 && !erro;

  return (
    <Modal visible={visivel} animationType="slide" transparent onRequestClose={onFechar}>
      <Pressable style={styles.backdrop} onPress={onFechar} accessibilityLabel="Fechar" />
      <View style={[styles.sheet, { paddingBottom: teclado + spacing.xxl }]}>
        <View style={styles.grabber} />
        <Txt variant="title">Onde você está?</Txt>
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          {motivo ?? 'A cidade define os feriados do calendário.'}
        </Txt>

        <Input
          placeholder="Nome da cidade"
          value={texto}
          onChangeText={setTexto}
          autoFocus
          autoCorrect={false}
        />

        <ScrollView keyboardShouldPersistTaps="handled" style={styles.lista}>
          {buscando && achadas.length === 0 && <ActivityIndicator color={colors.primary} />}
          {erro && (
            <Txt variant="caption" color={colors.danger}>
              {erro}
            </Txt>
          )}
          {semResultado && (
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              Nenhuma cidade com esse nome.
            </Txt>
          )}
          {achadas.map((c) => (
            <Pressable
              key={c.ibge}
              onPress={() => escolher(c)}
              disabled={salvando !== null}
              accessibilityRole="button"
              style={styles.linha}
            >
              <Ionicons name="location-outline" size={18} color={colors.onSurfaceVariant} />
              <Txt variant="bodyMedium" style={styles.flex}>
                {c.nome}
              </Txt>
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                {c.uf}
              </Txt>
              {salvando === c.ibge && <ActivityIndicator size="small" color={colors.primary} />}
            </Pressable>
          ))}
        </ScrollView>

        <Button label="Cancelar" variant="secondary" full onPress={onFechar} />
      </View>
    </Modal>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    flex: { flex: 1 },
    backdrop: { flex: 1, backgroundColor: colors.scrim },
    sheet: {
      maxHeight: '88%',
      backgroundColor: colors.surfaceHighest,
      borderTopLeftRadius: radius.xxl,
      borderTopRightRadius: radius.xxl,
      padding: spacing.xl,
      gap: spacing.md,
    },
    grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.outline, alignSelf: 'center' },
    lista: { maxHeight: 320 },
    linha: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: touch.min,
      paddingHorizontal: spacing.sm,
    },
  });

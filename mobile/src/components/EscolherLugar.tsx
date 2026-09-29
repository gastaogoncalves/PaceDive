import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { Input } from './Input';
import { Button } from './Button';
import { radius, spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { useAlturaTeclado } from '../lib/useTeclado';
import { filtrarLugares, lugarPorNome, simples, type Lugar } from '../lib/lugares';

interface Props {
  visivel: boolean;
  /** "De onde você sai?" / "Pra onde vai?" */
  titulo: string;
  lugares: Lugar[];
  /** O que já está escolhido (fica marcado). */
  atual?: string;
  onEscolher: (nome: string) => void;
  onFechar: () => void;
  /** Leva pra "Seus lugares" (cadastrar um novo). */
  onNovo: () => void;
}

// Folha de escolher o lugar da rota, por SETOR (pedido do dono): digita
// "casa" e aparecem as casas (Minha casa, Casa da namorada); "academia", as
// academias. Sem digitar, todos os setores. Nome que não é lugar salvo
// também vale ("Usar 'Padaria'") — só não fecha sozinho pelo GPS.
export function EscolherLugar({ visivel, titulo, lugares, atual, onEscolher, onFechar, onNovo }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const teclado = useAlturaTeclado();
  const [texto, setTexto] = useState('');

  useEffect(() => {
    if (!visivel) setTexto('');
  }, [visivel]);

  const grupos = useMemo(() => filtrarLugares(lugares, texto), [lugares, texto]);
  const digitado = texto.trim();
  // "Usar" só pra um nome novo — não quando o texto já é um lugar ou um setor.
  const podeUsarTexto =
    digitado.length > 0 && !lugarPorNome(lugares, digitado) && !grupos.some((g) => simples(g.setor) === simples(digitado));

  return (
    <Modal visible={visivel} animationType="slide" transparent onRequestClose={onFechar}>
      <Pressable style={styles.backdrop} onPress={onFechar} accessibilityLabel="Fechar" />
      <View style={[styles.sheet, { paddingBottom: teclado + spacing.xxl }]}>
        <View style={styles.grabber} />
        <Txt variant="title">{titulo}</Txt>

        <Input
          placeholder="Digite: casa, trabalho, academia…"
          value={texto}
          onChangeText={setTexto}
          autoFocus
          autoCorrect={false}
          maxLength={40}
        />

        <ScrollView keyboardShouldPersistTaps="handled" style={styles.lista}>
          {grupos.map((g) => (
            <View key={g.setor} style={styles.grupo}>
              <Txt variant="overline" color={colors.onSurfaceMuted} accessibilityRole="header">
                {g.setor}
              </Txt>
              {g.lugares.map((l) => {
                const marcado = !!atual && lugarPorNome([l], atual) !== undefined;
                return (
                  <Pressable
                    key={l.id}
                    onPress={() => onEscolher(l.nome)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: marcado }}
                    style={({ pressed }) => [styles.linha, (pressed || marcado) && { backgroundColor: colors.surfaceHigh }]}
                  >
                    <Ionicons name="location-outline" size={18} color={marcado ? colors.primaryText : colors.onSurfaceVariant} />
                    <View style={styles.flex}>
                      <Txt variant="bodyMedium" color={marcado ? colors.primaryText : colors.onSurface}>
                        {l.nome}
                      </Txt>
                      {!!l.endereco && (
                        <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
                          {l.endereco}
                        </Txt>
                      )}
                    </View>
                    {marcado && <Ionicons name="checkmark" size={18} color={colors.primaryText} />}
                  </Pressable>
                );
              })}
            </View>
          ))}

          {grupos.length === 0 && !podeUsarTexto && (
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              Nenhum lugar salvo ainda.
            </Txt>
          )}
          {podeUsarTexto && (
            <Pressable onPress={() => onEscolher(digitado)} accessibilityRole="button" style={styles.linha}>
              <Ionicons name="create-outline" size={18} color={colors.onSurfaceVariant} />
              <Txt variant="bodyMedium" style={styles.flex}>
                Usar "{digitado}"
              </Txt>
              <Txt variant="caption" color={colors.onSurfaceMuted}>
                sem GPS
              </Txt>
            </Pressable>
          )}
          <Pressable onPress={onNovo} accessibilityRole="button" style={styles.linha}>
            <Ionicons name="add" size={18} color={colors.onSurfaceVariant} />
            <Txt variant="bodyMedium" style={styles.flex}>
              Cadastrar um lugar
            </Txt>
          </Pressable>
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
    lista: { maxHeight: 380 },
    grupo: { gap: 2, marginBottom: spacing.md },
    linha: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: touch.min,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.md,
    },
  });

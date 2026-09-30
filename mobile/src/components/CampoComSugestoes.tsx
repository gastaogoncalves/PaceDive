import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { radius, spacing, touch, type as tipografia, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { filtrarLugares, simples, type Lugar } from '../lib/lugares';

// Campo de lugar do Contador ("De onde?", "Pra onde?"): digita e os lugares
// salvos aparecem logo embaixo, como sugestões (pedido do dono). Sem digitar,
// mostra todos, por setor. Nome que não é lugar salvo também vale.

const MAXIMO = 7;

export function CampoComSugestoes({
  rotulo,
  valor,
  lugares,
  outros = [],
  aoEscolher,
  aoAbrirLugares,
  foco = false,
}: {
  rotulo: string;
  /** O lugar já escolhido ('' = nenhum). */
  valor: string;
  lugares: Lugar[];
  /** Nomes já usados em medições que não são lugares salvos. */
  outros?: string[];
  aoEscolher: (nome: string) => void;
  aoAbrirLugares?: () => void;
  /** Já abre com o teclado (o passo acabou de aparecer). */
  foco?: boolean;
}) {
  const colors = useCores();
  const s = useMemo(() => criarEstilos(colors), [colors]);
  const ref = useRef<TextInput>(null);
  const [texto, setTexto] = useState(valor);
  const [aberto, setAberto] = useState(false);

  const opcoes = useMemo(() => {
    const salvos = filtrarLugares(lugares, texto).flatMap((g) => g.lugares.map((l) => ({ nome: l.nome, setor: g.setor })));
    const t = simples(texto);
    const soltos = outros
      .filter((n) => !lugares.some((l) => simples(l.nome) === simples(n)) && (!t || simples(n).includes(t)))
      .map((nome) => ({ nome, setor: '' }));
    return [...salvos, ...soltos].slice(0, MAXIMO);
  }, [lugares, outros, texto]);
  const digitado = texto.trim();
  const podeUsar = digitado.length > 0 && !opcoes.some((o) => simples(o.nome) === simples(digitado));

  const escolher = (nome: string) => {
    setTexto(nome);
    setAberto(false);
    ref.current?.blur();
    aoEscolher(nome);
  };

  return (
    <View>
      <View style={[s.campo, aberto && s.campoAberto]}>
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          {rotulo}
        </Txt>
        <TextInput
          ref={ref}
          value={texto}
          onChangeText={setTexto}
          onFocus={() => {
            setAberto(true);
            // Tocar num lugar já escolhido: o texto sai pra mostrar todos.
            if (valor && texto === valor) setTexto('');
          }}
          onBlur={() => {
            // Fechar sem escolher volta ao que estava.
            setTimeout(() => setAberto(false), 150);
            if (!texto.trim()) setTexto(valor);
          }}
          onSubmitEditing={() => digitado && escolher(opcoes[0]?.nome ?? digitado)}
          autoFocus={foco}
          placeholder="Casa, trabalho, academia…"
          placeholderTextColor={colors.onSurfaceMuted}
          autoCorrect={false}
          maxLength={40}
          returnKeyType="done"
          style={[s.entrada, { color: colors.onSurface }]}
          accessibilityLabel={rotulo}
        />
      </View>

      {aberto && (
        <View style={s.lista}>
          {opcoes.map((o) => (
            <Pressable
              key={o.nome}
              onPress={() => escolher(o.nome)}
              style={({ pressed }) => [s.opcao, pressed && { backgroundColor: colors.surfaceHigh }]}
              accessibilityRole="button"
            >
              <Ionicons name="location-outline" size={18} color={colors.onSurfaceVariant} />
              <Txt variant="body" style={s.flex} numberOfLines={1}>
                {o.nome}
              </Txt>
              {!!o.setor && simples(o.setor) !== simples(o.nome) && (
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  {o.setor}
                </Txt>
              )}
            </Pressable>
          ))}
          {podeUsar && (
            <Pressable
              onPress={() => escolher(digitado)}
              style={({ pressed }) => [s.opcao, pressed && { backgroundColor: colors.surfaceHigh }]}
              accessibilityRole="button"
            >
              <Ionicons name="create-outline" size={18} color={colors.onSurfaceVariant} />
              <Txt variant="body" style={s.flex} numberOfLines={1}>
                Usar "{digitado}"
              </Txt>
            </Pressable>
          )}
          {aoAbrirLugares && (
            <Pressable
              onPress={aoAbrirLugares}
              style={({ pressed }) => [s.opcao, s.rodape, pressed && { backgroundColor: colors.surfaceHigh }]}
              accessibilityRole="button"
            >
              <Ionicons name="add" size={18} color={colors.onSurfaceVariant} />
              <Txt variant="body" style={s.flex} color={colors.onSurfaceVariant}>
                Seus lugares
              </Txt>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    flex: { flex: 1 },
    campo: {
      backgroundColor: colors.surfaceHigh,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      minHeight: touch.min + 12,
    },
    campoAberto: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
    entrada: { ...tipografia.bodyMedium, paddingVertical: spacing.xs, outlineStyle: 'none' } as object,
    lista: {
      backgroundColor: colors.surfaceHigh,
      borderBottomLeftRadius: radius.md,
      borderBottomRightRadius: radius.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.outlineVariant,
      paddingVertical: spacing.xs,
    },
    opcao: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: touch.min,
      paddingHorizontal: spacing.md,
    },
    rodape: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
  });

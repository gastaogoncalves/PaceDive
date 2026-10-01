import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Txt } from './Txt';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { MOLA_SUAVE, SAIDA } from '../lib/movimento';

// Avisos empilhados ("Senha trocada", "Resumo baixado"…): um aviso escuro
// embaixo, com check verde. Entra de baixo; um novo empurra os antigos pra
// trás (sobem 12 px e encolhem 6% por posição); no máximo 3; cada um some
// sozinho em 3,2 s. Aprovado na prévia do dono.
//
// Só pra confirmação que a gota do +1 NÃO dá — criar tarefa, gasto etc. já
// tem a gota; aviso ali seria dizer a mesma coisa duas vezes.

const NA_TELA_MS = 3200;
const MAXIMO = 3;

interface Aviso {
  id: number;
  texto: string;
  /** 'ok' = check verde (confirmação); 'offline' = nuvem cortada, neutra. */
  tipo: 'ok' | 'offline';
}

let proximoId = 1;
let mostrar: ((a: Aviso) => void) | null = null;

/** Mostra um aviso curto embaixo da tela. */
export function avisar(texto: string, tipo: Aviso['tipo'] = 'ok'): void {
  mostrar?.({ id: proximoId++, texto, tipo });
}

export function Avisos() {
  const insets = useSafeAreaInsets();
  const [lista, setLista] = useState<Aviso[]>([]);

  useEffect(() => {
    mostrar = (a) => setLista((l) => [...l, a]);
    return () => {
      mostrar = null;
    };
  }, []);

  const tirar = (id: number) => setLista((l) => l.filter((a) => a.id !== id));
  // Acima do 3º mais novo sai sem esperar.
  const visiveis = lista.slice(-MAXIMO - 1);

  return (
    <View pointerEvents="none" style={[styles.palco, { bottom: insets.bottom + 84 }]}>
      {visiveis.map((a, i) => (
        <UmAviso
          key={a.id}
          texto={a.texto}
          tipo={a.tipo}
          posicao={visiveis.length - 1 - i}
          aoSumir={() => tirar(a.id)}
        />
      ))}
    </View>
  );
}

function UmAviso({
  texto,
  tipo,
  posicao,
  aoSumir,
}: {
  texto: string;
  tipo: Aviso['tipo'];
  posicao: number;
  aoSumir: () => void;
}) {
  const colors = useCores();
  const s = useMemo(() => criarEstilos(colors), [colors]);
  const entrada = useRef(new Animated.Value(0)).current; // 0 = embaixo, 1 = no lugar
  const pos = useRef(new Animated.Value(posicao)).current;
  const saida = useRef(new Animated.Value(0)).current; // 1 = foi embora
  const [altura, setAltura] = useState(56);
  const saindo = useRef(false);

  const sumir = () => {
    if (saindo.current) return;
    saindo.current = true;
    Animated.timing(saida, { toValue: 1, duration: 320, easing: SAIDA, useNativeDriver: true }).start(aoSumir);
  };

  useEffect(() => {
    Animated.timing(entrada, { toValue: 1, duration: 460, easing: MOLA_SUAVE, useNativeDriver: true }).start();
    const t = setTimeout(sumir, NA_TELA_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (posicao >= MAXIMO) sumir();
    Animated.timing(pos, { toValue: posicao, duration: 460, easing: MOLA_SUAVE, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posicao]);

  const sobe = Animated.add(
    Animated.add(
      entrada.interpolate({ inputRange: [0, 1], outputRange: [altura * 1.4, 0] }),
      pos.interpolate({ inputRange: [0, 5], outputRange: [0, -60] }),
    ),
    saida.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }),
  );
  const escala = Animated.multiply(
    pos.interpolate({ inputRange: [0, 5], outputRange: [1, 0.7] }),
    saida.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] }),
  );

  return (
    <Animated.View
      onLayout={(e) => setAltura(e.nativeEvent.layout.height)}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        s.aviso,
        {
          zIndex: 10 - posicao,
          opacity: saida.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [{ translateY: sobe }, { scale: escala }],
        },
      ]}
    >
      {tipo === 'offline' ? (
        <View style={[s.ok, { backgroundColor: colors.onSurfaceVariant }]}>
          <Ionicons name="cloud-offline-outline" size={13} color={colors.surface} />
        </View>
      ) : (
        <View style={s.ok}>
          <Ionicons name="checkmark" size={14} color={colors.onNovidade} />
        </View>
      )}
      <Txt variant="subheading" color={colors.surface} style={{ flex: 1 }}>
        {texto}
      </Txt>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  palco: { position: 'absolute', left: spacing.lg, right: spacing.lg, zIndex: 50, elevation: 20 },
});

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    aviso: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.lg,
      backgroundColor: colors.onSurface,
      // Sem `elevation`: o aviso some ficando transparente, e no Android a
      // sombra aparecia por dentro dele como um bloco cinza.
      shadowColor: colors.scrimForte,
      shadowOpacity: 0.18,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
    },
    ok: {
      width: 22,
      height: 22,
      borderRadius: radius.pill,
      backgroundColor: colors.novidade,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

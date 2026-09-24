import React, { useCallback, useMemo, useRef } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Txt } from './Txt';
import { Chip } from './Chip';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// O horário numa roda, como o seletor do próprio celular.
//
// Já foi um campo de texto (atrás do teclado, formato livre) e depois uma
// fileira de horários fixos — 08:00, 12:00, 14:00, 18:00, 20:00. A fileira
// resolvia o teclado e criava outro problema: cinco horários escolhidos por
// alguém que não era você. Reunião às 10h30 exigia setas, e o atalho não
// servia pra nada.
//
// A roda chega em qualquer horário com um gesto, e começa na PRÓXIMA HORA CHEIA
// a partir de agora — que é o horário mais provável de quem está marcando algo
// pra hoje, em vez de um 08:00 que não tem relação com nada.
//
// Feita em JavaScript de propósito: o seletor nativo exige módulo nativo, que
// só entra num APK novo. Esta chega por atualização, hoje.

const ALTURA_ITEM = 40;
const VISIVEIS = 3; // a do meio é a escolhida
const PASSO_MINUTO = 5;

const HORAS = Array.from({ length: 24 }, (_, i) => i);
const MINUTOS = Array.from({ length: 60 / PASSO_MINUTO }, (_, i) => i * PASSO_MINUTO);

const doisDigitos = (n: number) => String(n).padStart(2, '0');

/** A próxima hora cheia a partir de agora: 14:20 vira 15:00. */
function proximaHoraCheia(): string {
  const agora = new Date();
  return `${doisDigitos((agora.getHours() + 1) % 24)}:00`;
}

interface Props {
  /** 'HH:MM', ou vazio quando o compromisso não tem hora marcada. */
  valor: string;
  onMudar: (valor: string) => void;
}

export function SeletorDeHora({ valor, onMudar }: Props) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const temHora = valor !== '';

  const [h, m] = (valor || '00:00').split(':').map(Number);
  // Minuto fora do passo (um 14:07 vindo de antes) cai no degrau mais próximo
  // da roda, em vez de deixá-la numa posição que ela não tem.
  const indiceMinuto = Math.min(MINUTOS.length - 1, Math.round((m || 0) / PASSO_MINUTO));

  return (
    <View style={styles.wrap}>
      <Txt variant="caption" color={colors.onSurfaceVariant}>
        Horário
      </Txt>

      <View style={styles.escolha}>
        <Chip label="Sem horário" selected={!temHora} onPress={() => onMudar('')} />
        <Chip
          label="Com horário"
          selected={temHora}
          onPress={() => !temHora && onMudar(proximaHoraCheia())}
        />
      </View>

      {temHora && (
        <View style={styles.relogio}>
          <Roda
            itens={HORAS}
            indice={h || 0}
            rotulo="horas"
            onEscolher={(i) => onMudar(`${doisDigitos(HORAS[i])}:${doisDigitos(MINUTOS[indiceMinuto])}`)}
            colors={colors}
            styles={styles}
          />
          <Txt variant="numericLarge">:</Txt>
          <Roda
            itens={MINUTOS}
            indice={indiceMinuto}
            rotulo="minutos"
            onEscolher={(i) => onMudar(`${doisDigitos(h || 0)}:${doisDigitos(MINUTOS[i])}`)}
            colors={colors}
            styles={styles}
          />
        </View>
      )}
    </View>
  );
}

function Roda({
  itens,
  indice,
  rotulo,
  onEscolher,
  colors,
  styles,
}: {
  itens: number[];
  indice: number;
  rotulo: string;
  onEscolher: (indice: number) => void;
  colors: Paleta;
  styles: ReturnType<typeof criarEstilos>;
}) {
  const rolagem = useRef<ScrollView>(null);
  const ultimo = useRef(indice);

  // Posiciona na abertura. Por `scrollTo` depois do layout, e não pela prop
  // `contentOffset`, que é só do iOS — no Android a roda abriria sempre no 00.
  const posicionar = useCallback(() => {
    rolagem.current?.scrollTo({ y: indice * ALTURA_ITEM, animated: false });
  }, [indice]);

  const assentar = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const i = Math.max(
        0,
        Math.min(itens.length - 1, Math.round(e.nativeEvent.contentOffset.y / ALTURA_ITEM)),
      );
      if (i === ultimo.current) return;
      ultimo.current = i;
      Haptics.selectionAsync().catch(() => {});
      onEscolher(i);
    },
    [itens.length, onEscolher],
  );

  return (
    <View style={styles.roda} accessibilityLabel={`Escolher ${rotulo}`}>
      {/* A faixa do meio: é ali que está o valor escolhido. Fica atrás dos
          números e não recebe toque, pra não atrapalhar a rolagem. */}
      <View style={styles.faixa} pointerEvents="none" />

      <ScrollView
        ref={rolagem}
        onLayout={posicionar}
        showsVerticalScrollIndicator={false}
        snapToInterval={ALTURA_ITEM}
        decelerationRate="fast"
        // A roda mora dentro da folha, que também rola. Sem isto o Android
        // entrega o gesto pra folha e a roda não se mexe.
        nestedScrollEnabled
        contentContainerStyle={styles.conteudoRoda}
        // Os dois fins: arrastar e soltar devagar não gera "momentum", e só
        // ouvir um deles deixaria a roda parada num valor sem registrá-lo.
        onMomentumScrollEnd={assentar}
        onScrollEndDrag={assentar}
      >
        {itens.map((n) => (
          <View key={n} style={styles.item}>
            <Txt variant="title">{doisDigitos(n)}</Txt>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    wrap: { gap: spacing.sm },
    escolha: { flexDirection: 'row', gap: spacing.sm },
    relogio: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
      marginTop: spacing.sm,
    },
    roda: { width: 72, height: ALTURA_ITEM * VISIVEIS, justifyContent: 'center' },
    faixa: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: ALTURA_ITEM,
      height: ALTURA_ITEM,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceHigh,
    },
    // Uma altura de item acima e abaixo: é o que deixa o primeiro e o último
    // chegarem na faixa do meio.
    conteudoRoda: { paddingVertical: ALTURA_ITEM },
    item: { height: ALTURA_ITEM, alignItems: 'center', justifyContent: 'center' },
  });

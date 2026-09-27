import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  Alerta as Alert,
  Banner,
  Button,
  Card,
  Chip,
  EmptyState,
  Input,
  Loading,
  Screen,
  SectionLabel,
  Txt,
} from '../components';
import { useResource } from '../data/useResource';
import { createTiming, deleteTiming, getTimings } from '../data/api';
import { guardarCronometro, lerCronometro } from '../data/cronometroSalvo';
import {
  continuar,
  decorrido,
  duracaoEmMs,
  formatarDuracao,
  formatarRelogio,
  iniciar,
  pausar,
  resumir,
  type Cronometro,
  type Registro,
} from '../lib/contador';
import { shortStamp } from '../lib/date';
import { spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Contador: quanto tempo leva ir a um lugar ou fazer alguma coisa.
//
// Você dá um nome ("Casa → trabalho"), inicia, e ao chegar para e salva. Com
// algumas medições do mesmo nome, a tela passa a responder a pergunta que
// importa: quanto isso costuma levar.

const mesmoNome = (a: string, b: string) =>
  a.trim().toLowerCase().replace(/\s+/g, ' ') === b.trim().toLowerCase().replace(/\s+/g, ' ');

export function ContadorScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { data: registros, setData, primeiraCarga, refreshing, error, clearError, reload, mutate } =
    useResource<Registro[]>(getTimings, []);

  const [crono, setCrono] = useState<Cronometro | null>(null);
  const [rotulo, setRotulo] = useState('');
  const [agora, setAgora] = useState(() => Date.now());
  const [salvando, setSalvando] = useState(false);
  const [erroAoSalvar, setErroAoSalvar] = useState<string | null>(null);

  // Um cronômetro que ficou rodando com o app fechado continua de onde parou.
  useEffect(() => {
    lerCronometro().then((c) => {
      if (!c) return;
      setCrono(c);
      setRotulo(c.rotulo);
      setAgora(Date.now());
    });
  }, []);

  // O relógio só redesenha; quem sabe o tempo são as marcas no cronômetro.
  // Com milésimos na tela, redesenha a cada quadro (requestAnimationFrame,
  // ~60 por segundo) — o intervalo de 250 ms de antes faria os milésimos
  // pularem de 250 em 250. Só enquanto roda: parado, não gasta nada.
  const rodando = crono !== null && crono.rodandoDesde !== null;
  useEffect(() => {
    if (!rodando) return;
    let quadro = 0;
    const redesenhar = () => {
      setAgora(Date.now());
      quadro = requestAnimationFrame(redesenhar);
    };
    quadro = requestAnimationFrame(redesenhar);
    return () => cancelAnimationFrame(quadro);
  }, [rodando]);

  const resumos = useMemo(() => resumir(registros), [registros]);
  const doNomeAtual = rotulo.trim() ? resumos.find((r) => mesmoNome(r.rotulo, rotulo)) : undefined;
  const tempo = crono ? decorrido(crono, agora) : 0;

  function mudar(c: Cronometro | null) {
    setCrono(c);
    guardarCronometro(c);
  }

  function tocar() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }

  function escolherNome(nome: string) {
    setRotulo(nome);
    if (crono) mudar({ ...crono, rotulo: nome });
  }

  function comecar() {
    tocar();
    setErroAoSalvar(null);
    mudar(iniciar(rotulo.trim(), Date.now()));
  }

  async function pararESalvar() {
    if (!crono) return;
    tocar();
    // Para primeiro: o tempo medido é o do toque, não o de quando a rede
    // responder. Se salvar falhar, fica pausado aqui, sem perder nada.
    const parado = pausar(crono, Date.now());
    mudar(parado);

    // O tempo exato, em ms, vai junto; `seconds` segue arredondado (mínimo
    // 1) pra quem só lê segundos. Toque acidental (menos de 0,1 s) não salva.
    const millis = Math.round(decorrido(parado, Date.now()));
    if (millis < 100) {
      mudar(null);
      return;
    }
    const segundos = Math.max(1, Math.round(millis / 1000));

    setSalvando(true);
    setErroAoSalvar(null);
    try {
      const novo = await createTiming({
        label: rotulo.trim() || 'Sem nome',
        startedAt: new Date(parado.inicio).toISOString(),
        seconds: segundos,
        millis,
      });
      setData([novo, ...registros]);
      mudar(null);
    } catch (e) {
      setErroAoSalvar(e instanceof Error ? e.message : 'Não consegui salvar. Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  function descartar() {
    Alert.alert('Descartar a medição?', 'O tempo contado até aqui não será salvo.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Descartar',
        style: 'destructive',
        onPress: () => {
          setErroAoSalvar(null);
          mudar(null);
        },
      },
    ]);
  }

  function apagar(r: Registro) {
    Alert.alert('Apagar medição', `${r.label} · ${formatarDuracao(duracaoEmMs(r))}`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: () =>
          mutate(
            (prev) => prev.filter((x) => x.id !== r.id),
            () => deleteTiming(r.id),
          ),
      },
    ]);
  }

  if (primeiraCarga) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  return (
    <Screen onRefresh={reload} refreshing={refreshing}>
      {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}
      {erroAoSalvar && (
        <Banner tone="danger" message={erroAoSalvar} onDismiss={() => setErroAoSalvar(null)} />
      )}

      <Card>
        {/* Com milésimos, "1:02:03,456" passa da largura da tela no tamanho
            grande: encolhe pra caber numa linha em vez de quebrar. */}
        <Txt
          variant="cronometro"
          center
          numberOfLines={1}
          adjustsFontSizeToFit
          color={rodando ? colors.onSurface : colors.onSurfaceVariant}
        >
          {formatarRelogio(tempo)}
        </Txt>
        <Txt variant="callout" center color={colors.onSurfaceMuted}>
          {!crono ? 'Parado' : rodando ? 'Contando' : 'Pausado'}
          {doNomeAtual ? ` · costuma levar ${formatarDuracao(doNomeAtual.media)}` : ''}
        </Txt>

        <View style={{ height: spacing.lg }} />
        <Input
          label="O que você está medindo?"
          placeholder="Ex.: Casa → trabalho"
          value={rotulo}
          onChangeText={escolherNome}
          maxLength={60}
          returnKeyType="done"
        />

        {resumos.length > 0 && (
          <View style={styles.chips}>
            {resumos.slice(0, 6).map((r) => (
              <Chip
                key={r.rotulo}
                label={r.rotulo}
                selected={mesmoNome(r.rotulo, rotulo)}
                onPress={() => escolherNome(r.rotulo)}
              />
            ))}
          </View>
        )}

        <View style={{ height: spacing.lg }} />
        {!crono ? (
          <Button label="Iniciar" icon="play" full onPress={comecar} />
        ) : (
          <>
            <View style={styles.linha}>
              <Button
                label={rodando ? 'Pausar' : 'Continuar'}
                icon={rodando ? 'pause' : 'play'}
                variant="secondary"
                style={styles.flex}
                onPress={() => {
                  tocar();
                  mudar(rodando ? pausar(crono, Date.now()) : continuar(crono, Date.now()));
                }}
              />
              <Button
                label={erroAoSalvar ? 'Salvar' : 'Parar e salvar'}
                icon="stop"
                style={styles.flex}
                loading={salvando}
                onPress={pararESalvar}
              />
            </View>
            <View style={{ height: spacing.sm }} />
            <Button label="Descartar" variant="ghost" full onPress={descartar} />
          </>
        )}
      </Card>

      <SectionLabel>Seus tempos</SectionLabel>
      {resumos.length === 0 ? (
        <Card>
          <EmptyState
            icon="stopwatch-outline"
            title="Nenhuma medição ainda"
            body="Dê um nome, toque em Iniciar e, ao terminar, em Parar e salvar. Com algumas medições, aparece quanto cada coisa costuma levar."
          />
        </Card>
      ) : (
        resumos.map((r) => (
          <Card key={r.rotulo}>
            <View style={styles.linhaResumo}>
              <Txt variant="bodyMedium" style={styles.flex} numberOfLines={1}>
                {r.rotulo}
              </Txt>
              <Txt variant="numeric">{formatarDuracao(r.media)}</Txt>
            </View>
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              {r.vezes === 1
                ? 'média de 1 medição'
                : `média de ${r.vezes} medições · melhor ${formatarDuracao(r.melhor)} · última ${formatarDuracao(r.ultimo)}`}
            </Txt>
          </Card>
        ))
      )}

      {registros.length > 0 && (
        <>
          <SectionLabel>Últimas medições</SectionLabel>
          <Card padded={false}>
            {registros.slice(0, 10).map((r, i) => (
              <View key={r.id} style={[styles.registro, i > 0 && styles.divisor]}>
                <View style={styles.flex}>
                  <Txt variant="body" numberOfLines={1}>
                    {r.label}
                  </Txt>
                  <Txt variant="caption" color={colors.onSurfaceMuted}>
                    {shortStamp(r.startedAt)} ·{' '}
                    {new Date(r.startedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </Txt>
                </View>
                <Txt variant="numeric">{formatarDuracao(duracaoEmMs(r))}</Txt>
                <Pressable
                  onPress={() => apagar(r)}
                  style={styles.lixeira}
                  accessibilityRole="button"
                  accessibilityLabel={`Apagar medição ${r.label}`}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.onSurfaceMuted} />
                </Pressable>
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    flex: { flex: 1 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
    linha: { flexDirection: 'row', gap: spacing.md },
    linhaResumo: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: 2 },
    registro: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingLeft: spacing.lg,
      minHeight: touch.min + spacing.md,
    },
    divisor: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
    lixeira: {
      width: touch.min,
      height: touch.min,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

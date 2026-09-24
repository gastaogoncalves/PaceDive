import React, { useCallback, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, View, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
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
import { apiIsConfigured, createEvent, deleteEvent, getEvents, updateEvent } from '../data/api';
import {
  EVENT_LABEL,
  EVENT_REPEATS,
  EVENT_TYPES,
  REPEAT_LABEL,
  REPETICOES_MENSAIS,
  type AppEvent,
  type EventRepeat,
  type EventType,
  CORES_DE_EVENTO,
  type CorDeEvento,
} from '../data/types';
import { eventColor, radius, spacing, useCores, touch } from '../theme';
import type { Paleta } from '../theme/paletas';
import { addDays, humanDate, longDate, todayISO, WEEKDAYS_FULL, weekdayIndex } from '../lib/date';
import { useAlturaTeclado } from '../lib/useTeclado';
import { Alerta as Alert, Calendario, SeletorDeHora } from '../components';
import { expandir, rotuloDeRepeticao } from '../lib/recorrencia';

export function CalendarioScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { data: events, loading, refreshing, error, clearError, reload, mutate } = useResource(
    getEvents,
    [] as AppEvent[],
  );
  const [criando, setCriando] = useState(false);
  const [diaAberto, setDiaAberto] = useState<string | null>(null);
  const hoje = todayISO();

  // Agrupa por data e joga o passado pro fim, colapsado numa seção só.
  const { futuros, passados } = useMemo(() => {
    // Expande a recorrência antes de listar: "toda semana" tem que aparecer
    // toda semana. A janela vai de hoje a um ano — o bastante pro calendário e
    // pra lista, e com fim, porque repetição sem fim não tem lista.
    const ordenado = expandir(events, addDays(hoje, -365), addDays(hoje, 365));
    // Com um dia escolhido na grade, a lista mostra SÓ aquele dia. Sem
    // escolha, volta a ser a agenda daqui pra frente.
    const futuros = diaAberto
      ? ordenado.filter((e) => e.date === diaAberto)
      : ordenado.filter((e) => e.date >= hoje);
    const passados = ordenado.filter((e) => e.date < hoje).reverse();
    const porData = new Map<string, AppEvent[]>();
    for (const e of futuros) porData.set(e.date, [...(porData.get(e.date) ?? []), e]);
    return { futuros: [...porData.entries()], passados };
  }, [events, hoje, diaAberto]);

  // As cores de cada dia, pro sublinhado do calendário.
  //
  // Repetidas viram uma só: dois compromissos da mesma cor no mesmo dia não
  // dizem mais do que um, e duas faixas iguais lado a lado só ocupam espaço.
  const coresPorDia = useMemo(() => {
    const mapa: Record<string, string[]> = {};
    for (const e of expandir(events, addDays(hoje, -60), addDays(hoje, 120))) {
      const cor = e.color ?? eventColor(colors)[e.type] ?? colors.onSurfaceMuted;
      const atual = mapa[e.date] ?? [];
      if (!atual.includes(cor)) mapa[e.date] = [...atual, cor];
    }
    return mapa;
  }, [events, colors, hoje]);

  const remove = useCallback(
    (ev: AppEvent) => {
      Alert.alert('Excluir compromisso', `"${ev.title}" será removido.`, [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () =>
            mutate(
              (prev) => prev.filter((e) => e.id !== ev.id),
              () => deleteEvent(ev.id),
            ),
        },
      ]);
    },
    [mutate],
  );

  const save = useCallback(
    async (draft: Omit<AppEvent, 'id'>, corPraTodos: boolean) => {
      setCriando(false);
      try {
        const created = await createEvent(draft);
        mutate((prev) => [...prev, created], async () => {});

        // Repinta os que já existiam daquele tipo.
        //
        // Um por um, e não numa rota nova: são poucos compromissos por tipo num
        // app pessoal, e uma rota de atualização em massa é superfície a mais
        // pra manter e proteger por causa de um laço de três itens.
        if (corPraTodos && draft.color) {
          const mesmos = events.filter((e) => e.type === draft.type && e.color !== draft.color);
          await Promise.allSettled(mesmos.map((e) => updateEvent(e.id, { color: draft.color })));
          if (mesmos.length > 0) reload();
        }
      } catch (e) {
        Alert.alert('Não consegui criar', e instanceof Error ? e.message : 'Tente de novo.');
      }
    },
    [mutate, events, reload],
  );

  if (loading) return <Screen><Loading /></Screen>;

  return (
    <>
      <Screen onRefresh={reload} refreshing={refreshing}>
        {!apiIsConfigured && (
          <Banner tone="warning" message="Dados de exemplo — configure EXPO_PUBLIC_API_URL no .env." />
        )}
        {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

        {/* A grade vem primeiro: a pergunta de quem abre o calendário é "o que
            tem nos próximos dias", e uma lista corrida não responde isso — ela
            mostra o que existe, não o que está vazio. Duas semanas porque é o
            horizonte em que se remarca alguma coisa. */}
        <Card>
          <Calendario
            semanas={2}
            marcados={coresPorDia}
            selecionado={diaAberto}
            onSelecionar={(dia) => setDiaAberto(diaAberto === dia ? null : dia)}
          />
        </Card>

        <Button label="Novo compromisso" icon="add" full onPress={() => setCriando(true)} />

        {futuros.length === 0 ? (
          <Card>
            <EmptyState
              icon="calendar-clear-outline"
              title={diaAberto ? 'Dia livre' : 'Agenda livre'}
              body={
                diaAberto
                  ? `Nada marcado em ${humanDate(diaAberto)}.`
                  : 'Nenhum compromisso daqui pra frente.'
              }
              actionLabel="Marcar algo"
              onAction={() => setCriando(true)}
            />
          </Card>
        ) : (
          futuros.map(([data, itens]) => (
            <View key={data} style={styles.group}>
              <SectionLabel>{humanDate(data)}</SectionLabel>
              <Card padded={false}>
                {itens.map((e, i) => (
                  <View key={e.id}>
                    {i > 0 && <View style={styles.divider} />}
                    <View style={styles.row}>
                      <View
                        style={[
                          styles.rail,
                          { backgroundColor: e.color ?? eventColor(colors)[e.type] ?? colors.onSurfaceMuted },
                        ]}
                      />
                      <View style={styles.texts}>
                        <Txt variant="bodyMedium" numberOfLines={2}>
                          {e.title}
                        </Txt>
                        <Txt variant="caption" color={colors.onSurfaceMuted}>
                          {EVENT_LABEL[e.type] ?? e.type}
                          {e.time ? ` · ${e.time}` : ''}
                          {e.repeat && e.repeat !== 'nenhum' ? ` · ${REPEAT_LABEL[e.repeat].toLowerCase()}` : ''}
                        </Txt>
                      </View>
                      <Pressable
                        onPress={() => remove(e)}
                        hitSlop={12}
                        accessibilityRole="button"
                        accessibilityLabel={`Excluir ${e.title}`}
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.onSurfaceMuted} />
                      </Pressable>
                    </View>
                  </View>
                ))}
              </Card>
            </View>
          ))
        )}

        {passados.length > 0 && (
          <View style={styles.group}>
            <SectionLabel>Já passou</SectionLabel>
            <Card padded={false}>
              {passados.slice(0, 10).map((e, i) => (
                <View key={e.id}>
                  {i > 0 && <View style={styles.divider} />}
                  <View style={styles.row}>
                    <View style={[styles.rail, { backgroundColor: colors.outlineVariant }]} />
                    <View style={styles.texts}>
                      <Txt variant="bodyMedium" color={colors.onSurfaceMuted} numberOfLines={1}>
                        {e.title}
                      </Txt>
                      <Txt variant="caption" color={colors.onSurfaceMuted}>
                        {humanDate(e.date)}
                      </Txt>
                    </View>
                  </View>
                </View>
              ))}
            </Card>
          </View>
        )}
      </Screen>

      <EventSheet visible={criando} onClose={() => setCriando(false)} onSave={save} />
    </>
  );
}


const NOME_DA_COR: Record<string, string> = {
  blue: 'Azul',
  violet: 'Violeta',
  pink: 'Rosa',
  green: 'Verde',
  warning: 'Âmbar',
  danger: 'Vermelho',
};

function EventSheet({
  visible,
  onClose,
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (draft: Omit<AppEvent, 'id'>, corPraTodos: boolean) => void;
}) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const teclado = useAlturaTeclado();
  const [title, setTitle] = useState('');
  // Nada vem escolhido: a seção de cor aparece só DEPOIS do tipo, e com um
  // tipo pré-selecionado ela apareceria de cara — a ordem que se pediu se
  // perderia logo no primeiro desenho da tela.
  const [type, setType] = useState<EventType>('');
  // Tipo escrito à mão, quando nenhum dos sugeridos serve.
  const [outroTipo, setOutroTipo] = useState('');
  const [cor, setCor] = useState<CorDeEvento>('blue');
  // Vale pra série toda daquele tipo, e não só pra este compromisso.
  const [corPraTodos, setCorPraTodos] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState('');
  const [repeat, setRepeat] = useState<EventRepeat>('nenhum');

  const ehOutro = outroTipo !== '';
  const ehMensal = REPETICOES_MENSAIS.includes(repeat);
  const tipoFinal = ehOutro ? outroTipo.trim() : type;

  const reset = () => {
    setTitle('');
    setType('');
    setOutroTipo('');
    setCor('blue');
    setCorPraTodos(false);
    setDate(todayISO());
    setTime('');
    setRepeat('nenhum');
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fechar" />
      <View style={[styles.sheet, { paddingBottom: teclado + spacing.xxl }]}>
        <View style={styles.grabber} />
        {/* O conteúdo rola.
            
            A folha cresceu com a grade do calendário dentro, e folha que não
            rola simplesmente esconde o que não coube — foi o que fazia o campo
            de horário ficar inalcançável atrás do teclado. `maxHeight` impede
            que ela tome a tela inteira, e `keyboardShouldPersistTaps` deixa
            tocar num chip sem precisar fechar o teclado antes. */}
        <ScrollView
          contentContainerStyle={styles.conteudo}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
        <Txt variant="title">Novo compromisso</Txt>

        <Input label="O quê?" placeholder="Ex.: Reunião semanal" value={title} onChangeText={setTitle} autoFocus />

        <View style={styles.field}>
          <Txt variant="caption" color={colors.onSurfaceVariant}>
            Tipo
          </Txt>
          {/* Sem bolinha: a cor agora é escolhida embaixo, e uma bolinha por
              tipo dizia uma cor que não era a que ia valer. Duas cores pro
              mesmo compromisso, uma delas mentindo. */}
          <View style={styles.chips}>
            {EVENT_TYPES.map((t) => (
              <Chip
                key={t}
                label={EVENT_LABEL[t]}
                selected={type === t && !ehOutro}
                onPress={() => {
                  setType(t);
                  setOutroTipo('');
                }}
              />
            ))}
            <Chip
              label="Outro"
              selected={ehOutro}
              onPress={() => {
                setOutroTipo(outroTipo || ' ');
                setType('');
              }}
            />
          </View>

          {ehOutro && (
            <Input
              placeholder="Ex.: dentista, aniversário, viagem"
              value={outroTipo.trim()}
              onChangeText={setOutroTipo}
              autoFocus
            />
          )}
        </View>

        {!!tipoFinal && (
          <View style={styles.field}>
            <Txt variant="caption" color={colors.onSurfaceVariant}>
              Cor de "{EVENT_LABEL[tipoFinal] ?? tipoFinal}"
            </Txt>

            {/* Em lista, e não numa fileira de bolinhas.
                
                Bolinha sem nome obriga a adivinhar qual é qual, e numa fileira
                que rola as últimas ficam fora da tela. Em lista cada cor tem
                nome, o alvo de toque é a linha inteira e nada some na borda. */}
            {CORES_DE_EVENTO.map((nome) => (
              <Pressable
                key={nome}
                onPress={() => setCor(nome)}
                accessibilityRole="button"
                accessibilityState={{ selected: cor === nome }}
                style={[styles.linhaCor, cor === nome && styles.linhaCorAtiva]}
              >
                <View style={[styles.amostra, { backgroundColor: colors[nome] }]} />
                <Txt variant="bodyMedium" style={styles.flex}>
                  {NOME_DA_COR[nome]}
                </Txt>
                {cor === nome && <Ionicons name="checkmark" size={18} color={colors.primary} />}
              </Pressable>
            ))}

            {/* Pintar um por um seria refazer a escolha a cada compromisso do
                mesmo assunto. Isto resolve o passado junto com o presente. */}
            <Pressable
              onPress={() => setCorPraTodos((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: corPraTodos }}
              style={styles.linhaCor}
            >
              <Ionicons
                name={corPraTodos ? 'checkbox' : 'square-outline'}
                size={20}
                color={corPraTodos ? colors.primary : colors.onSurfaceMuted}
              />
              <Txt variant="bodyMedium" style={styles.flex}>
                Usar em todos os "{EVENT_LABEL[tipoFinal] ?? tipoFinal}"
              </Txt>
            </Pressable>
          </View>
        )}

        <View style={styles.field}>
          <Txt variant="caption" color={colors.onSurfaceVariant}>
            Quando
          </Txt>

          {/* Os atalhos de "hoje / amanhã / em uma semana" saíram: a grade faz
              o mesmo em um toque e faz também o que eles não faziam. Dois
              caminhos pra mesma escolha é um a mais. */}
          <Calendario selecionado={date} onSelecionar={setDate} />

          <Txt variant="caption" color={colors.onSurfaceMuted}>
            {longDate(date)}
          </Txt>
        </View>

        <View style={styles.field}>
          <Txt variant="caption" color={colors.onSurfaceVariant}>
            Repetição
          </Txt>
          <View style={styles.chips}>
            {EVENT_REPEATS.map((r) => {
              // "Todo mês" acende também quando uma das variações dele está
              // escolhida — senão, ao abrir as opções, a linha de cima parecia
              // ter perdido a seleção.
              const ativo = r === 'mensal' ? ehMensal : repeat === r;
              return (
                <Chip
                  key={r}
                  label={rotuloDeRepeticao(r === 'mensal' ? 'mensal' : r, date)}
                  selected={ativo}
                  onPress={() => setRepeat(r)}
                />
              );
            })}
          </View>

          {/* As variações aparecem só depois de escolher mensal. Postas junto
              com as outras, seriam sete opções na tela e cinco delas raras. */}
          {ehMensal && (
            <View style={styles.chips}>
              {REPETICOES_MENSAIS.map((r) => (
                <Chip
                  key={r}
                  label={rotuloDeRepeticao(r, date)}
                  selected={repeat === r}
                  onPress={() => setRepeat(r)}
                />
              ))}
            </View>
          )}
        </View>

        <SeletorDeHora valor={time} onMudar={setTime} />

        </ScrollView>

        <View style={styles.actions}>
          <Button label="Cancelar" variant="secondary" onPress={onClose} style={styles.flex} />
          <Button
            label="Criar"
            disabled={!title.trim() || !tipoFinal}
            onPress={() => {
              onSave(
                {
                  title: title.trim(),
                  type: tipoFinal,
                  date,
                  time: time.trim() || null,
                  repeat,
                  color: colors[cor],
                },
                corPraTodos,
              );
              reset();
            }}
            style={styles.flex}
          />
        </View>
      </View>
    </Modal>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
  flex: { flex: 1 },
  group: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  rail: { width: 3, alignSelf: 'stretch', borderRadius: 2, minHeight: 36 },
  texts: { flex: 1, gap: 2 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant, marginLeft: spacing.lg },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    // Nunca a tela inteira: o que fica atrás precisa continuar visível pra
    // folha parecer folha, e não outra tela.
    maxHeight: '88%',
    backgroundColor: colors.surfaceHighest,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    padding: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.outline, alignSelf: 'center' },
  conteudo: { gap: spacing.lg, paddingBottom: spacing.md },
  field: { gap: spacing.sm },
  amostra: { width: 20, height: 20, borderRadius: radius.pill },
  linhaCor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touch.min,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  linhaCorAtiva: { backgroundColor: colors.surfaceHigh },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.md },
});

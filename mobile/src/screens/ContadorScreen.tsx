import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import {
  Alerta as Alert,
  Banner,
  Button,
  CampoComSugestoes,
  Card,
  Chip,
  EditarValor,
  EmptyState,
  Input,
  Loading,
  Screen,
  SectionLabel,
  Txt,
  avisar,
} from '../components';
import { useResource } from '../data/useResource';
import { buscarEndereco, createTiming, criarLugar, deleteTiming, getLugares, getTimings, updateTiming, type EnderecoAchado } from '../data/api';
import { comecarVigia, lerTrajeto, localizacaoExiste, pararVigia } from '../data/localizacao';
import { comTrajeto, encerrarGps, montarMedicao, quandoOGpsMudarAMedicao } from '../data/medicaoAutomatica';
import { destinos as juntarDestinos, distanciaMetros, lugarPorNome, setorDoNome, type Destino, type Lugar } from '../lib/lugares';
import { guardarCronometro, lerCronometro } from '../data/cronometroSalvo';
import {
  MEIOS,
  continuar,
  decorrido,
  formatarDuracao,
  formatarRelogio,
  iniciar,
  marcar,
  pausar,
  pontasDoRotulo,
  resumir,
  rotuloDoMeio,
  type Cronometro,
  type Meio,
  type Registro,
} from '../lib/contador';
import { camposDaMedicao, mudancaDaMedicao } from '../lib/edicaoDeMedicao';
import { simularRota } from '../lib/simulacao';
import { animarLayout, SAIDA, SEM_SOMBRA_CINZA } from '../lib/movimento';
import { radius, spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Contador: quanto tempo leva ir a um lugar ou fazer alguma coisa.
//
// Um passo por vez (pedido do dono): de onde → pra onde → como vai; aí vira
// uma linha ("Casa → Faculdade · moto"), inicia e, ao chegar, para e salva. No caminho dá pra MARCAR PONTOS
// ("Estação"): o trecho até ali fica guardado com o meio dele, e o próximo
// começa com outro meio se for o caso (pedido do dono). Com algumas medições,
// a tela responde quanto cada rota — e cada trecho — costuma levar.
// Os destinos ficam compactos; trechos e medições (e a edição) moram na tela da
// rota. Embaixo, "Simular rota" estima quanto deve levar (lib/simulacao.ts).

const mesmoNome = (a: string, b: string) =>
  a.trim().toLowerCase().replace(/\s+/g, ' ') === b.trim().toLowerCase().replace(/\s+/g, ' ');

const ICONE_DO_MEIO: Record<Meio, keyof typeof MaterialCommunityIcons.glyphMap> = {
  a_pe: 'walk',
  bicicleta: 'bicycle',
  moto: 'motorbike',
  carro: 'car',
  onibus: 'bus',
  trem: 'train',
};

function IconeMeio({ meio, cor }: { meio: Meio | null | undefined; cor: string }) {
  if (!meio) return null;
  return <MaterialCommunityIcons name={ICONE_DO_MEIO[meio]} size={16} color={cor} />;
}

export function ContadorScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { data: registros, setData, primeiraCarga, refreshing, error, clearError, reload, mutate } =
    useResource<Registro[]>(getTimings, []);

  const [crono, setCrono] = useState<Cronometro | null>(null);
  // O que se escolhe, um passo por vez (pedido do dono): de onde → pra onde →
  // como vai. Escolhidos os três, vira uma linha só ("Casa → Trabalho · a pé").
  const [de, setDe] = useState('');
  const [para, setPara] = useState('');
  const [meio, setMeio] = useState<Meio | null>(null);
  const [pronto, setPronto] = useState(false);
  const [agora, setAgora] = useState(() => Date.now());
  const [salvando, setSalvando] = useState(false);
  const [erroAoSalvar, setErroAoSalvar] = useState<string | null>(null);
  const [marcando, setMarcando] = useState(false);
  const [editando, setEditando] = useState<Registro | null>(null);
  const [simulando, setSimulando] = useState(false);
  const navigation = useNavigation<{ navigate: (tela: string, params?: object) => void }>();
  const { data: lugares, setData: setLugares } = useResource<Lugar[]>(getLugares, []);
  const enderecos = useEnderecosNoCampo(lugares, setLugares);
  const [vigiando, setVigiando] = useState<string | null>(null);
  const rotulo = para ? `${de} → ${para}` : de;

  // Voltando da tela da rota (onde se edita), as medições podem ter mudado.
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  function mostrarRotulo(r: string) {
    const p = pontasDoRotulo(r);
    if (p.origem === 'Início') {
      setDe(r);
      setPara('');
    } else {
      setDe(p.origem);
      setPara(p.destino);
    }
  }

  // Um cronômetro que ficou rodando com o app fechado continua de onde parou.
  useEffect(() => {
    lerCronometro().then((c) => {
      if (!c) return;
      setCrono(c);
      mostrarRotulo(c.rotulo);
      setMeio(c.meio ?? null);
      setPronto(true);
      setAgora(Date.now());
    });
  }, []);

  // O GPS marcou um ponto ou viu a chegada (e a medição foi salva): a tela
  // relê o cronômetro e as medições.
  useEffect(
    () =>
      quandoOGpsMudarAMedicao(() => {
        lerCronometro().then((c) => {
          setCrono(c);
          if (!c) setVigiando(null);
        });
        reload();
      }),
    [reload],
  );

  // O relógio só redesenha; quem sabe o tempo são as marcas no cronômetro.
  const rodando = crono !== null && crono.rodandoDesde !== null;
  useEffect(() => {
    if (!rodando) return;
    setAgora(Date.now());
    const id = setInterval(() => setAgora(Date.now()), 250);
    return () => clearInterval(id);
  }, [rodando]);

  const resumos = useMemo(() => resumir(registros), [registros]);
  // Medições com pontas ("Casa → Faculdade") entram nos Destinos; o resto
  // ("Corrida") fica em "Outros tempos".
  const destinos = useMemo(() => juntarDestinos(registros), [registros]);
  const [destinoAberto, setDestinoAberto] = useState<string | null>(null);
  const abrirDestino = (nome: string) => {
    animarLayout();
    setDestinoAberto((atual) => (atual === nome ? null : nome));
  };
  const outros = useMemo(
    () => resumos.filter((r) => pontasDoRotulo(r.rotulo).origem === 'Início'),
    [resumos],
  );
  // Nomes já usados nas medições (pontas e pontos marcados): também viram
  // sugestão, mesmo sem ser lugar salvo.
  const nomesUsados = useMemo(() => {
    const nomes = new Set<string>();
    for (const r of registros) {
      const p = pontasDoRotulo(r.label);
      if (p.origem === 'Início') continue;
      nomes.add(p.origem);
      nomes.add(p.destino);
      for (const t of r.segments ?? []) if (t.ate) nomes.add(t.ate);
    }
    return [...nomes];
  }, [registros]);
  const doNomeAtual = rotulo.trim()
    ? resumos.find((r) => mesmoNome(r.rotulo, rotulo) && (!meio || r.meio === meio))
    : undefined;
  const tempo = crono ? decorrido(crono, agora) : 0;
  const marcas = crono?.marcas ?? [];

  // Pontos já usados nesta rota, pra marcar com um toque.
  const pontosConhecidos = useMemo(() => {
    const nomes = new Set<string>();
    for (const r of registros) {
      if (!rotulo.trim() || !mesmoNome(r.label, rotulo)) continue;
      for (const t of r.segments ?? []) if (t.ate) nomes.add(t.ate);
    }
    return [...nomes].slice(0, 6);
  }, [registros, rotulo]);

  function mudar(c: Cronometro | null) {
    setCrono(c);
    guardarCronometro(c);
  }

  function tocar() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }

  function inverter() {
    if (!de || !para) return;
    setDe(para);
    setPara(de);
  }

  async function comecar() {
    tocar();
    setErroAoSalvar(null);
    mudar(iniciar(rotulo.trim(), Date.now(), meio));
    // O GPS grava o caminho (pro mapa da rota). Se o destino é um lugar
    // salvo, também fecha a medição ao chegar — e marca sozinho os pontos já
    // usados nesta rota que também são lugares.
    if (!localizacaoExiste) return;
    const destino = lugarPorNome(lugares, pontasDoRotulo(rotulo).destino) ?? null;
    const pontos = pontosConhecidos.map((n) => lugarPorNome(lugares, n)).filter((l): l is Lugar => !!l && l.id !== destino?.id);
    const r = await comecarVigia({ destino, pontos }).catch(() => 'negada' as const);
    if (r === 'negada') {
      avisar('Sem a localização, pare a medição você mesmo');
      return;
    }
    if (!destino) {
      // Nome solto, sem endereço: não há onde "chegar". Avisa na hora, pra
      // ninguém esperar a medição parar sozinha (dono, 02/10).
      avisar(`"${pontasDoRotulo(rotulo).destino}" não tem endereço salvo · pare a medição ao chegar`);
      return;
    }
    if (r !== 'ok' && r !== 'so-com-app-aberto') return;
    setVigiando(destino.nome);
    avisar(r === 'ok' ? `Paro sozinho ao chegar em ${destino.nome}` : 'Com o app aberto, paro sozinho ao chegar');
  }

  function largarVigia() {
    setVigiando(null);
    encerrarGps();
  }

  function marcarPonto(nome: string, proximo: Meio | null) {
    if (!crono) return;
    tocar();
    setMarcando(false);
    setMeio(proximo);
    mudar(marcar(crono, nome, proximo, Date.now()));
  }

  async function pararESalvar() {
    if (!crono) return;
    tocar();
    // Para primeiro: o tempo medido é o do toque, não o de quando a rede
    // responder. Se salvar falhar, fica pausado aqui, sem perder nada.
    const parado = pausar(crono, Date.now());
    mudar(parado);

    // O GPS para agora (o caminho termina aqui), mas o que ele gravou fica
    // até a medição estar salva.
    const alvo = vigiando ? lugarPorNome(lugares, vigiando) ?? null : null;
    setVigiando(null);
    pararVigia().catch(() => {});
    if (alvo) explicarPorQueNaoParou(alvo);
    const fim = Date.now();
    const medicao = montarMedicao({ ...parado, rotulo }, fim);
    if (!medicao) {
      largarVigia();
      mudar(null);
      return;
    }

    setSalvando(true);
    setErroAoSalvar(null);
    try {
      // O caminho só vai fora depois de salvo: se a rede falhar, o próximo
      // "Salvar" ainda leva ele.
      const novo = await createTiming(await comTrajeto(medicao, parado, fim));
      encerrarGps();
      setData([novo, ...registros]);
      mudar(null);
    } catch (e) {
      setErroAoSalvar(e instanceof Error ? e.message : 'Não consegui salvar. Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  // Parou na mão uma medição que devia parar sozinha: diz o porquê, em vez
  // de deixar a pessoa sem saber (dono, 06/10: "não parou quando cheguei").
  async function explicarPorQueNaoParou(alvo: Lugar) {
    const caminho = await lerTrajeto();
    const ultimo = caminho[caminho.length - 1];
    if (!ultimo) {
      avisar('O celular não mandou a localização durante a medição · deixe a bateria do PaceDive "Sem restrições"');
      return;
    }
    const m = Math.round(distanciaMetros(ultimo, alvo));
    // Longe demais: parou antes de propósito, não é defeito.
    if (m > alvo.raio && m <= 800) {
      avisar(`Você parou a ${m} m do ponto salvo de ${alvo.nome} · acerte o ponto em Seus lugares`);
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
          largarVigia();
          mudar(null);
        },
      },
    ]);
  }

  async function salvarEdicao(v: Record<string, string>) {
    const r = editando;
    if (!r) return;
    const patch = mudancaDaMedicao(r, v);
    const salvo = await updateTiming(r.id, patch);
    setData(registros.map((x) => (x.id === r.id ? { ...x, ...patch, ...salvo } : x)));
    setEditando(null);
  }

  async function apagar(r: Registro) {
    await mutate(
      (prev) => prev.filter((x) => x.id !== r.id),
      () => deleteTiming(r.id),
    );
    setEditando(null);
  }

  if (primeiraCarga) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  // Trecho em andamento: do último ponto (ou do início) até agora.
  const inicioDoTrecho = marcas.length ? marcas[marcas.length - 1].ms : 0;
  const abrirLugares = () => navigation.navigate('Lugares');

  return (
    <>
      <Screen onRefresh={reload} refreshing={refreshing}>
        {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}
        {erroAoSalvar && (
          <Banner tone="danger" message={erroAoSalvar} onDismiss={() => setErroAoSalvar(null)} />
        )}

        <Card>
          {/* Encolhe pra caber numa linha em qualquer tela, em vez de quebrar. */}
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
          {crono && vigiando && (
            <View style={styles.vigia}>
              <Ionicons name="location" size={14} color={colors.primaryText} />
              <Txt variant="caption" color={colors.primaryText}>
                Paro sozinho ao chegar em {vigiando}
              </Txt>
            </View>
          )}

          {/* Os pontos já marcados nesta medição, como uma linha do tempo. */}
          {crono && marcas.length > 0 && (
            <View style={styles.marcas}>
              {marcas.map((m, i) => {
                const antes = i === 0 ? 0 : marcas[i - 1].ms;
                return (
                  <View key={`${m.nome}-${i}`} style={styles.marca}>
                    <IconeMeio meio={m.meio} cor={colors.onSurfaceVariant} />
                    <Txt variant="caption" style={styles.flex} numberOfLines={1}>
                      {i === 0 ? de : marcas[i - 1].nome} → {m.nome}
                    </Txt>
                    <Txt variant="caption" color={colors.onSurfaceVariant}>
                      {formatarRelogio(m.ms - antes)}
                    </Txt>
                  </View>
                );
              })}
              <View style={styles.marca}>
                <IconeMeio meio={crono.meio} cor={colors.primaryText} />
                <Txt variant="caption" color={colors.primaryText} style={styles.flex} numberOfLines={1}>
                  Agora: desde {marcas[marcas.length - 1].nome}
                </Txt>
                <Txt variant="caption" color={colors.primaryText}>
                  {formatarRelogio(tempo - inicioDoTrecho)}
                </Txt>
              </View>
            </View>
          )}

          <View style={{ height: spacing.lg }} />
          {pronto ? (
            // Escolhido: uma linha só. Tocar reabre os passos (parado).
            <View style={styles.resumo}>
              <Pressable
                onPress={() => !crono && setPronto(false)}
                disabled={!!crono}
                style={styles.resumoTexto}
                accessibilityRole="button"
                accessibilityLabel={`${rotulo}${meio ? `, ${rotuloDoMeio(meio)}` : ''}. Alterar`}
              >
                <IconeMeio meio={meio} cor={colors.onSurfaceVariant} />
                <View style={styles.flex}>
                  <Txt variant="bodyMedium" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                    {rotulo}
                  </Txt>
                  {!!meio && (
                    <Txt variant="caption" color={colors.onSurfaceMuted}>
                      {rotuloDoMeio(meio).toLowerCase()}
                    </Txt>
                  )}
                </View>
              </Pressable>
              {!crono && !!para && (
                <Pressable onPress={inverter} hitSlop={6} style={styles.botaoRedondo} accessibilityRole="button" accessibilityLabel="Inverter: volta">
                  <Ionicons name="swap-horizontal" size={18} color={colors.onSurfaceVariant} />
                </Pressable>
              )}
            </View>
          ) : (
            <View style={styles.passos}>
              <CampoComSugestoes
                key={`de-${de}`}
                rotulo="De onde?"
                valor={de}
                lugares={lugares}
                outros={nomesUsados}
                aoEscolher={(n) => {
                  setDe(n);
                  if (mesmoNome(n, para)) setPara('');
                }}
                aoAbrirLugares={abrirLugares}
                {...enderecos}
              />
              {!!de && (
                <Aparecer>
                  <CampoComSugestoes
                    key={`para-${para}`}
                    rotulo="Pra onde?"
                    valor={para}
                    lugares={lugares.filter((l) => !mesmoNome(l.nome, de))}
                    outros={nomesUsados.filter((n) => !mesmoNome(n, de))}
                    aoEscolher={setPara}
                    aoAbrirLugares={abrirLugares}
                    {...enderecos}
                  />
                </Aparecer>
              )}
              {!!de && !!para && (
                <Aparecer>
                  <Txt variant="caption" color={colors.onSurfaceVariant}>
                    Como você vai?
                  </Txt>
                  <View style={styles.chips}>
                    {MEIOS.map((m) => (
                      <Chip
                        key={m.valor}
                        label={m.rotulo}
                        selected={meio === m.valor}
                        onPress={() => {
                          setMeio(m.valor);
                          setPronto(true);
                        }}
                      />
                    ))}
                  </View>
                </Aparecer>
              )}
            </View>
          )}

          {!crono ? (
            pronto && (
              <Aparecer>
                <View style={{ height: spacing.lg }} />
                <Button label="Iniciar" icon="play" full onPress={comecar} />
              </Aparecer>
            )
          ) : (
            <>
              <View style={{ height: spacing.lg }} />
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
              <Button label="Marcar ponto" icon="flag-outline" variant="secondary" full onPress={() => setMarcando(true)} />
              <View style={{ height: spacing.sm }} />
              <Button label="Descartar" variant="ghost" full onPress={descartar} />
            </>
          )}
        </Card>

        {/* Destinos (pedido do dono, 04/10): um por lugar de chegada; tocar
            abre quanto leva de cada lugar de onde já se saiu. Um aberto por
            vez, sem fundo destacado (só o chevron muda). */}
        {destinos.length > 0 && <SectionLabel>Destinos</SectionLabel>}
        {destinos.length > 0 && (
          <Card padded={false}>
            {destinos.map((d, i) => (
              <LinhaDeDestino
                key={d.nome}
                destino={d}
                setor={setorDoNome(lugares, d.nome)}
                aberto={destinoAberto === d.nome}
                primeira={i === 0}
                colors={colors}
                aoTocar={() => abrirDestino(d.nome)}
                aoAbrirRota={(id, origem) => navigation.navigate('Rota', { id, origem })}
              />
            ))}
          </Card>
        )}

        {outros.length > 0 && (
          <>
            <SectionLabel>Outros tempos</SectionLabel>
            <Card padded={false}>
              {outros.map((r, i) => (
                <Pressable
                  key={`${r.rotulo}|${r.meio ?? ''}`}
                  onPress={() => setEditando(registros.find((x) => mesmoNome(x.label, r.rotulo) && (x.mode ?? null) === r.meio) ?? null)}
                  style={({ pressed }) => [styles.linhaCompacta, i > 0 && styles.divisor, pressed && { backgroundColor: colors.surfaceHigh }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Editar ${r.rotulo}`}
                >
                  <IconeMeio meio={r.meio} cor={colors.onSurfaceVariant} />
                  <Txt variant="body" style={styles.flex} numberOfLines={1}>
                    {r.rotulo}
                  </Txt>
                  <Txt variant="numeric">{formatarDuracao(r.media)}</Txt>
                </Pressable>
              ))}
            </Card>
          </>
        )}

        {resumos.length === 0 && (
          <Card>
            <EmptyState icon="stopwatch-outline" title="Nenhuma medição ainda" />
          </Card>
        )}

        {/* Simular rota: quanto deve levar, pelo que já foi medido. */}
        <Card padded={false}>
          <Pressable
            onPress={() => setSimulando((v) => !v)}
            style={({ pressed }) => [styles.linhaCompacta, pressed && { backgroundColor: colors.surfaceHigh }]}
            accessibilityRole="button"
            accessibilityState={{ expanded: simulando }}
          >
            <MaterialCommunityIcons name="map-clock-outline" size={20} color={colors.onSurfaceVariant} />
            <Txt variant="bodyMedium" style={styles.flex}>
              Simular rota
            </Txt>
            <Ionicons name={simulando ? 'chevron-up' : 'chevron-down'} size={18} color={colors.onSurfaceMuted} />
          </Pressable>
          {simulando && (
            <Aparecer>
              <SimularRota registros={registros} lugares={lugares} nomesUsados={nomesUsados} enderecos={enderecos} />
            </Aparecer>
          )}
        </Card>
      </Screen>

      <MarcarPonto
        visivel={marcando}
        sugestoes={pontosConhecidos}
        meioAtual={crono?.meio ?? meio}
        aoFechar={() => setMarcando(false)}
        aoMarcar={marcarPonto}
      />

      <EditarValor
        key={editando ? `m${editando.id}` : 'fechado'}
        titulo="Editar medição"
        campos={editando ? camposDaMedicao(editando) : null}
        onFechar={() => setEditando(null)}
        onSalvar={salvarEdicao}
        onExcluir={editando ? () => apagar(editando) : undefined}
        rotuloExcluir="Apagar medição"
      />
    </>
  );
}

/** Cada passo novo entra deslizando de leve (só no motor nativo). */
function Aparecer({ children }: { children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 280, easing: SAIDA, useNativeDriver: true }).start();
  }, [v]);
  return (
    <Animated.View
      {...SEM_SOMBRA_CINZA}
      style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) }] }}
    >
      {children}
    </Animated.View>
  );
}

/** Simular: de onde, pra onde e (se quiser) como — e a estimativa. */
type EnderecosNoCampo = {
  buscarEndereco: (q: string) => Promise<EnderecoAchado[]>;
  aoEscolherEndereco: (e: EnderecoAchado) => Promise<string>;
};

/**
 * Endereços de verdade nos campos de lugar (pedido do dono: "não pega os
 * endereços do Google Maps"). Busca perto dos seus lugares; escolher um
 * endereço já salva ele como lugar — assim a chegada automática e a
 * simulação por distância funcionam com ele.
 */
function useEnderecosNoCampo(lugares: Lugar[], setLugares: (ls: Lugar[]) => void): EnderecosNoCampo {
  const [lat, lng] = [lugares[0]?.lat, lugares[0]?.lng];
  const buscar = useCallback(
    (q: string) => buscarEndereco(q, lat !== undefined && lng !== undefined ? { lat, lng } : null),
    [lat, lng],
  );
  const escolher = useCallback(
    async (e: EnderecoAchado) => {
      const perto50m = (l: Lugar) => Math.abs(l.lat - e.lat) < 0.0005 && Math.abs(l.lng - e.lng) < 0.0005;
      const ja = lugares.find((l) => perto50m(l) || mesmoNome(l.nome, e.nome));
      if (ja) return ja.nome;
      const nome = e.nome.slice(0, 40);
      try {
        const novo = await criarLugar({
          nome,
          lat: e.lat,
          lng: e.lng,
          raio: 150,
          endereco: [e.nome, e.detalhe].filter(Boolean).join(' · ').slice(0, 200),
          setor: null,
        });
        setLugares([...lugares, novo]);
        // Só a rua: a chegada automática ficaria no meio dela. Avisa onde acertar.
        if (e.aproximado) avisar(`${novo.nome}: o mapa só achou a rua · acerte o ponto em Seus lugares`);
        return novo.nome;
      } catch (e) {
        avisar(`Não consegui salvar o endereço${e instanceof Error ? ` · ${e.message}` : ''}`);
        return nome;
      }
    },
    [lugares, setLugares],
  );
  return { buscarEndereco: buscar, aoEscolherEndereco: escolher };
}

function SimularRota({
  registros,
  lugares,
  nomesUsados,
  enderecos,
}: {
  registros: Registro[];
  lugares: Lugar[];
  nomesUsados: string[];
  enderecos: EnderecosNoCampo;
}) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [de, setDe] = useState('');
  const [para, setPara] = useState('');
  const [meio, setMeio] = useState<Meio | null>(null);
  const r = useMemo(() => (de && para ? simularRota(registros, lugares, de, para, meio) : null), [registros, lugares, de, para, meio]);

  return (
    <View style={styles.simulacao}>
      <CampoComSugestoes rotulo="De onde?" valor={de} lugares={lugares} outros={nomesUsados} aoEscolher={setDe} {...enderecos} />
      <CampoComSugestoes
        rotulo="Pra onde?"
        valor={para}
        lugares={lugares.filter((l) => !mesmoNome(l.nome, de))}
        outros={nomesUsados.filter((n) => !mesmoNome(n, de))}
        aoEscolher={setPara}
        {...enderecos}
      />
      <View style={styles.chips}>
        {MEIOS.map((m) => (
          <Chip key={m.valor} label={m.rotulo} selected={meio === m.valor} onPress={() => setMeio(meio === m.valor ? null : m.valor)} />
        ))}
      </View>
      {!!de && !!para && (
        <Aparecer key={`${de}|${para}|${meio ?? ''}`}>
          <View style={styles.estimativa}>
            {r ? (
              <>
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  ESTIMATIVA
                </Txt>
                <Txt variant="numericLarge">≈ {formatarDuracao(r.ms)}</Txt>
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  {r.fonte === 'medido'
                    ? r.vezes === 1
                      ? 'pela sua medição dessa rota'
                      : `média das suas ${r.vezes} medições dessa rota`
                    : r.fonte === 'volta'
                      ? `pela volta (${r.vezes === 1 ? '1 medição' : `${r.vezes} medições`})`
                      : r.fonte === 'distancia'
                        ? `${r.km.toFixed(1).replace('.', ',')} km pelas ruas · ${rotuloDoMeio(r.meio).toLowerCase()} · sem medição dessa rota ainda`
                        : 'juntando os trechos que você já mediu'}
                </Txt>
                {r.fonte === 'trechos' &&
                  r.partes.map((p, i) => (
                    <View key={i} style={styles.marca}>
                      <IconeMeio meio={p.meio} cor={colors.onSurfaceVariant} />
                      <Txt variant="caption" style={styles.flex} numberOfLines={1}>
                        {p.de} → {p.para}
                      </Txt>
                      <Txt variant="caption" color={colors.onSurfaceVariant}>
                        {formatarDuracao(p.ms)}
                      </Txt>
                    </View>
                  ))}
              </>
            ) : (
              <Txt variant="callout" color={colors.onSurfaceMuted}>
                Ainda não dá pra estimar: meça essa rota uma vez ou salve os dois lugares.
              </Txt>
            )}
          </View>
        </Aparecer>
      )}
    </View>
  );
}

type Retangulo = { x: number; y: number; largura: number; altura: number };

/**
 * Um destino numa linha (nome + setor). Aberto, uma linha por lugar de onde
 * já se saiu pra ir até lá, com a média; tocar nela abre a rota do par
 * (histórico, trechos, mapa) — a linha mede onde está pra crescer até a tela.
 */
function LinhaDeDestino({
  destino,
  setor,
  aberto,
  primeira,
  colors,
  aoTocar,
  aoAbrirRota,
}: {
  destino: Destino;
  setor: string;
  aberto: boolean;
  primeira: boolean;
  colors: Paleta;
  aoTocar: () => void;
  aoAbrirRota: (id: string, origem: Retangulo | null) => void;
}) {
  const divisor = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant };
  return (
    <View style={!primeira && divisor}>
      <Pressable
        onPress={aoTocar}
        accessibilityRole="button"
        accessibilityState={{ expanded: aberto }}
        accessibilityLabel={`${destino.nome}: tempos até lá`}
        style={({ pressed }) => [estilosDoDestino.linha, pressed && { backgroundColor: colors.surfaceHigh }]}
      >
        <MaterialCommunityIcons name="map-marker-outline" size={20} color={colors.onSurfaceVariant} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="bodyMedium" numberOfLines={1}>
            {destino.nome}
          </Txt>
          <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
            {mesmoNome(setor, destino.nome) ? '' : `${setor} · `}
            {destino.origens.length} {destino.origens.length === 1 ? 'origem' : 'origens'}
          </Txt>
        </View>
        <Ionicons name={aberto ? 'chevron-up' : 'chevron-down'} size={18} color={colors.onSurfaceMuted} />
      </Pressable>
      {aberto &&
        destino.origens.map((o) => (
          <LinhaDeOrigem key={o.nome} origem={o} colors={colors} aoAbrir={(r) => aoAbrirRota(o.rotaId, r)} />
        ))}
    </View>
  );
}

function LinhaDeOrigem({
  origem,
  colors,
  aoAbrir,
}: {
  origem: Destino['origens'][number];
  colors: Paleta;
  aoAbrir: (r: Retangulo | null) => void;
}) {
  const ref = useRef<View>(null);
  const abrir = () => {
    const v = ref.current;
    if (!v) return aoAbrir(null);
    v.measureInWindow((x, y, largura, altura) => aoAbrir(largura > 0 && altura > 0 ? { x, y, largura, altura } : null));
  };
  return (
    <Pressable
      onPress={abrir}
      accessibilityRole="button"
      accessibilityLabel={`De ${origem.nome}: média ${formatarDuracao(origem.media)}, melhor ${formatarDuracao(origem.melhor)}`}
      style={({ pressed }) => pressed && { backgroundColor: colors.surfaceHigh }}
    >
      <View ref={ref} collapsable={false} style={estilosDoDestino.origem}>
        <IconeMeio meio={origem.meio} cor={colors.onSurfaceVariant} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="body" numberOfLines={1}>
            de {origem.nome}
          </Txt>
          <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
            {origem.vezes} {origem.vezes === 1 ? 'vez' : 'vezes'} · melhor {formatarDuracao(origem.melhor)}
          </Txt>
        </View>
        <Txt variant="numeric">{formatarDuracao(origem.media)}</Txt>
        <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceMuted} />
      </View>
    </Pressable>
  );
}

const estilosDoDestino = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minHeight: touch.min + 8 },
  // Recuada até o texto do destino (ícone 20 + espaço): lê como "dentro" dele.
  origem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.lg + 20 + spacing.md, paddingRight: spacing.lg, paddingVertical: spacing.sm, minHeight: touch.min + 4 },
});

function MarcarPonto({
  visivel,
  sugestoes,
  meioAtual,
  aoFechar,
  aoMarcar,
}: {
  visivel: boolean;
  sugestoes: string[];
  meioAtual: Meio | null;
  aoFechar: () => void;
  aoMarcar: (nome: string, proximo: Meio | null) => void;
}) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const [nome, setNome] = useState('');
  const [proximo, setProximo] = useState<Meio | null>(meioAtual);

  useEffect(() => {
    if (visivel) {
      setNome('');
      setProximo(meioAtual);
    }
  }, [visivel, meioAtual]);

  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={aoFechar}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} onPress={aoFechar} />
      <View style={styles.folha}>
        <Txt variant="title">Marcar ponto</Txt>
        <Txt variant="callout" color={colors.onSurfaceVariant}>
          O tempo até aqui vira um trecho. Ex.: Estação.
        </Txt>
        <Input label="Onde você está?" placeholder="Ex.: Estação" value={nome} onChangeText={setNome} maxLength={40} autoFocus />
        {sugestoes.length > 0 && (
          <View style={styles.chips}>
            {sugestoes.map((s) => (
              <Chip key={s} label={s} selected={mesmoNome(s, nome)} onPress={() => setNome(s)} />
            ))}
          </View>
        )}
        <Txt variant="caption" color={colors.onSurfaceVariant}>
          Daqui pra frente, como você vai?
        </Txt>
        <View style={styles.chips}>
          {MEIOS.map((m) => (
            <Chip
              key={m.valor}
              label={m.rotulo}
              selected={proximo === m.valor}
              onPress={() => setProximo(proximo === m.valor ? null : m.valor)}
            />
          ))}
        </View>
        <View style={styles.linha}>
          <Button label="Cancelar" variant="secondary" style={styles.flex} onPress={aoFechar} />
          <Button label="Marcar" icon="flag" style={styles.flex} disabled={!nome.trim()} onPress={() => aoMarcar(nome, proximo)} />
        </View>
      </View>
    </Modal>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    flex: { flex: 1 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
    linha: { flexDirection: 'row', gap: spacing.md },
    vigia: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: spacing.xs },
    passos: { gap: spacing.md },
    resumo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    resumoTexto: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: touch.min + 8,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceHigh,
    },
    botaoRedondo: { width: touch.min + 8, height: touch.min + 8, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceHigh },
    linhaCompacta: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, minHeight: touch.min + 8 },
    simulacao: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
    estimativa: { gap: 4, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
    marcas: {
      marginTop: spacing.md,
      paddingTop: spacing.sm,
      gap: spacing.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.outlineVariant,
    },
    marca: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    divisor: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
    folha: {
      position: 'absolute',
      left: spacing.lg,
      right: spacing.lg,
      top: '18%',
      borderRadius: radius.xxl,
      padding: spacing.xl,
      gap: spacing.md,
      backgroundColor: colors.surfaceHighest,
    },
  });

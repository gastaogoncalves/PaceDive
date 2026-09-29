import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  Alerta as Alert,
  Banner,
  Button,
  Card,
  Chip,
  EditarValor,
  EmptyState,
  EscolherLugar,
  Input,
  Loading,
  Screen,
  SectionLabel,
  Txt,
  avisar,
  type CampoEdicao,
} from '../components';
import { useResource } from '../data/useResource';
import { createTiming, deleteTiming, getLugares, getTimings, updateTiming } from '../data/api';
import { comecarVigia, localizacaoExiste, pararVigia } from '../data/localizacao';
import { comTrajeto, encerrarGps, montarMedicao, quandoOGpsMudarAMedicao } from '../data/medicaoAutomatica';
import { useNavigation } from '@react-navigation/native';
import { lugarPorNome, macroRotas, setorDoNome, type Lugar, type MacroRota } from '../lib/lugares';
import { guardarCronometro, lerCronometro } from '../data/cronometroSalvo';
import {
  MEIOS,
  continuar,
  decorrido,
  duracaoEmMs,
  ehMeio,
  formatarDuracao,
  formatarRelogio,
  iniciar,
  lerDuracao,
  marcar,
  meioPrincipal,
  pausar,
  pontasDoRotulo,
  resumir,
  resumirTrechos,
  rotuloDoMeio,
  trechosDe,
  type Cronometro,
  type Meio,
  type Registro,
  type Trecho,
} from '../lib/contador';
import { shortStamp } from '../lib/date';
import { radius, spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Contador: quanto tempo leva ir a um lugar ou fazer alguma coisa.
//
// Você dá um nome ("Casa → Faculdade"), escolhe como vai (moto, carro, a pé…),
// inicia e, ao chegar, para e salva. No caminho dá pra MARCAR PONTOS
// ("Estação"): o trecho até ali fica guardado com o meio dele, e o próximo
// começa com outro meio se for o caso (pedido do dono). Com algumas medições,
// a tela responde quanto cada rota — e cada trecho — costuma levar.
// Tocar numa medição edita (nome, tempo, meio e cada trecho).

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
  const [rotulo, setRotulo] = useState('');
  const [meio, setMeio] = useState<Meio | null>(null);
  const [agora, setAgora] = useState(() => Date.now());
  const [salvando, setSalvando] = useState(false);
  const [erroAoSalvar, setErroAoSalvar] = useState<string | null>(null);
  const [marcando, setMarcando] = useState(false);
  const [editando, setEditando] = useState<Registro | null>(null);
  const navigation = useNavigation<{ navigate: (tela: string, params?: object) => void }>();
  const { data: lugares } = useResource<Lugar[]>(getLugares, []);
  const [vigiando, setVigiando] = useState<string | null>(null);
  const [escolhendo, setEscolhendo] = useState<'de' | 'para' | null>(null);

  // Um cronômetro que ficou rodando com o app fechado continua de onde parou.
  useEffect(() => {
    lerCronometro().then((c) => {
      if (!c) return;
      setCrono(c);
      setRotulo(c.rotulo);
      setMeio(c.meio ?? null);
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
  const trechos = useMemo(() => resumirTrechos(registros), [registros]);
  // Rotas com pontas ("Casa → Faculdade") viram cards de ida e volta; o resto
  // ("Corrida") fica em "Outros tempos".
  const rotas = useMemo(() => macroRotas(registros), [registros]);
  const rotasPorSetor = useMemo(() => {
    const grupos = new Map<string, { titulo: string; rotas: MacroRota[]; mostrarTitulo: boolean }>();
    for (const r of rotas) {
      const [sa, sb] = [setorDoNome(lugares, r.a), setorDoNome(lugares, r.b)];
      const titulo = `${sa} ⇄ ${sb}`;
      const k = [sa, sb].map((x) => x.toLowerCase()).sort().join('|');
      const g = grupos.get(k) ?? { titulo, rotas: [], mostrarTitulo: false };
      g.rotas.push(r);
      if (!mesmoNome(sa, r.a) || !mesmoNome(sb, r.b)) g.mostrarTitulo = true;
      grupos.set(k, g);
    }
    return [...grupos.values()];
  }, [rotas, lugares]);
  const outros = useMemo(() => {
    const p0 = (n: string) => pontasDoRotulo(n);
    return resumos.filter((r) => {
      const p = p0(r.rotulo);
      return p.origem === 'Início' && p.destino === 'Chegada';
    });
  }, [resumos]);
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

  function escolherNome(nome: string) {
    setRotulo(nome);
    // Rota conhecida: já vem com o meio da última vez.
    if (!crono) {
      // Com trechos, começa com o meio do PRIMEIRO (moto até a estação),
      // não o principal (o trem, que é o trecho mais longo).
      const ultima = registros.find((r) => mesmoNome(r.label, nome));
      const primeiro = ultima?.segments?.[0]?.meio ?? ultima?.mode;
      if (primeiro) setMeio(primeiro);
    }
    if (crono) mudar({ ...crono, rotulo: nome });
  }

  function escolherMeio(m: Meio) {
    const novo = meio === m ? null : m;
    setMeio(novo);
    // Rodando: muda o meio do trecho ATUAL.
    if (crono) mudar({ ...crono, meio: novo });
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
    if (!destino || (r !== 'ok' && r !== 'so-com-app-aberto')) return;
    setVigiando(destino.nome);
    avisar(r === 'ok' ? `Paro sozinho ao chegar em ${destino.nome}` : 'Com o app aberto, paro sozinho ao chegar')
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
    setVigiando(null);
    pararVigia().catch(() => {});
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

  // ---------------------------------------------------------------- edição
  const OPCOES_DE_MEIO = MEIOS.map((m) => ({ valor: m.valor, rotulo: m.rotulo }));

  function camposDe(r: Registro): CampoEdicao[] {
    const campos: CampoEdicao[] = [{ chave: 'nome', rotulo: 'Nome', valor: r.label }];
    const partes = r.segments ?? [];
    if (partes.length > 1) {
      const { destino } = pontasDoRotulo(r.label);
      partes.forEach((t, i) => {
        const ate = t.ate ?? destino;
        campos.push({
          chave: `t${i}`,
          rotulo: `Tempo até ${ate}`,
          valor: formatarRelogio(t.ms),
          placeholder: '00:12:30 ou 12 (minutos)',
        });
        campos.push({ chave: `m${i}`, rotulo: `Como foi até ${ate}`, valor: t.meio ?? '', opcoes: OPCOES_DE_MEIO, opcional: true });
      });
    } else {
      campos.push({
        chave: 'tempo',
        rotulo: 'Tempo',
        valor: formatarRelogio(duracaoEmMs(r)),
        placeholder: '00:25:10 ou 25 (minutos)',
      });
      campos.push({ chave: 'meio', rotulo: 'Como foi', valor: r.mode ?? '', opcoes: OPCOES_DE_MEIO, opcional: true });
    }
    return campos;
  }

  async function salvarEdicao(v: Record<string, string>) {
    const r = editando;
    if (!r) return;
    const partes = r.segments ?? [];
    let patch: Parameters<typeof updateTiming>[1];
    if (partes.length > 1) {
      const novas: Trecho[] = partes.map((t, i) => {
        const ms = lerDuracao(v[`t${i}`] ?? '');
        if (ms === null) throw new Error(`Não entendi o tempo até ${t.ate ?? 'a chegada'}. Use 00:12:30 ou só os minutos.`);
        const m = v[`m${i}`];
        return { ate: t.ate, ms, meio: ehMeio(m) ? m : null };
      });
      patch = { label: v.nome.trim(), segments: novas, mode: meioPrincipal(novas) };
    } else {
      const ms = lerDuracao(v.tempo ?? '');
      if (ms === null) throw new Error('Não entendi o tempo. Use 00:25:10 ou só os minutos.');
      patch = { label: v.nome.trim(), millis: ms, mode: ehMeio(v.meio) ? v.meio : null };
    }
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
  const { origem } = pontasDoRotulo(rotulo);
  // O nome em partes, mesmo pela metade ("Casa →"), pros chips De/Para.
  const partes = rotulo.split(/\s*(?:→|->)\s*/);
  const temSeta = partes.length >= 2;
  const deReal = temSeta ? partes[0].trim() : '';
  const para = temSeta ? partes[partes.length - 1].trim() : '';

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
                      {i === 0 ? origem : marcas[i - 1].nome} → {m.nome}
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
          <Input
            label="O que você está medindo?"
            placeholder="Ex.: Casa → Faculdade"
            value={rotulo}
            onChangeText={escolherNome}
            maxLength={60}
            returnKeyType="done"
          />

          {/* De / Para pelos lugares salvos, por setor: "saindo de casa — de
              qual casa?" (EscolherLugar). Monta "Minha casa → Poá". */}
          {!crono && (
            <View style={styles.dePara}>
              <CampoDeLugar
                rotulo="Saindo de"
                valor={deReal}
                setor={deReal ? setorDoNome(lugares, deReal) : ''}
                onPress={() => setEscolhendo('de')}
                colors={colors}
              />
              <Pressable
                onPress={() => deReal && para && escolherNome(`${para} → ${deReal}`)}
                disabled={!deReal || !para}
                hitSlop={6}
                style={styles.inverter}
                accessibilityRole="button"
                accessibilityLabel="Inverter: volta"
              >
                <Ionicons name="swap-vertical" size={20} color={deReal && para ? colors.onSurfaceVariant : colors.outline} />
              </Pressable>
              <CampoDeLugar
                rotulo="Indo para"
                valor={para}
                setor={para ? setorDoNome(lugares, para) : ''}
                onPress={() => setEscolhendo('para')}
                colors={colors}
              />
            </View>
          )}
          {!crono && (
            <Pressable
              onPress={() => navigation.navigate('Lugares')}
              style={styles.linkLugares}
              accessibilityRole="button"
              accessibilityLabel="Seus lugares"
            >
              <Ionicons name="location-outline" size={16} color={colors.onSurfaceVariant} />
              <Txt variant="caption" color={colors.onSurfaceVariant} style={styles.flex}>
                {lugares.length
                  ? `Seus lugares (${lugares.length}) · o GPS para sozinho ao chegar num deles`
                  : 'Salve sua casa, o trabalho… e o GPS para sozinho ao chegar'}
              </Txt>
              <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceMuted} />
            </Pressable>
          )}

          {resumos.length > 0 && !crono && (
            <View style={styles.chips}>
              {[...new Set(resumos.map((r) => r.rotulo))].slice(0, 6).map((nome) => (
                <Chip key={nome} label={nome} selected={mesmoNome(nome, rotulo)} onPress={() => escolherNome(nome)} />
              ))}
            </View>
          )}

          <Txt variant="caption" color={colors.onSurfaceVariant} style={{ marginTop: spacing.md }}>
            {crono && marcas.length > 0 ? 'Como está indo neste trecho' : 'Como você vai'}
          </Txt>
          <View style={styles.chips}>
            {MEIOS.map((m) => (
              <Chip key={m.valor} label={m.rotulo} selected={meio === m.valor} onPress={() => escolherMeio(m.valor)} />
            ))}
          </View>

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
              <Button label="Marcar ponto" icon="flag-outline" variant="secondary" full onPress={() => setMarcando(true)} />
              <View style={{ height: spacing.sm }} />
              <Button label="Descartar" variant="ghost" full onPress={descartar} />
            </>
          )}
        </Card>

        {rotas.length > 0 && (
          <>
            <SectionLabel>Suas rotas</SectionLabel>
            {/* Por setor: "Casa ⇄ Academia" junta Minha casa ⇄ Poá e
                Casa da namorada ⇄ Smart Fit. Setor que é o próprio lugar
                (um só) não ganha título. */}
            {rotasPorSetor.map((g) => (
              <View key={g.titulo} style={styles.grupoDeRotas}>
                {g.mostrarTitulo && (
                  <Txt variant="overline" color={colors.onSurfaceMuted} accessibilityRole="header">
                    {g.titulo}
                  </Txt>
                )}
                {g.rotas.map((r) => (
                  <CardDeRota
                    key={r.id}
                    rota={r}
                    colors={colors}
                    onAbrir={(origem) => navigation.navigate('Rota', { id: r.id, origem })}
                  />
                ))}
              </View>
            ))}
          </>
        )}

        {(outros.length > 0 || rotas.length === 0) && <SectionLabel>{rotas.length ? 'Outros tempos' : 'Seus tempos'}</SectionLabel>}
        {resumos.length === 0 ? (
          <Card>
            <EmptyState
              icon="stopwatch-outline"
              title="Nenhuma medição ainda"
              body="Dê um nome, escolha como vai e toque em Iniciar. No caminho, marque pontos (ex.: a estação) pra saber o tempo de cada trecho."
            />
          </Card>
        ) : (
          outros.map((r) => (
            <Card key={`${r.rotulo}|${r.meio ?? ''}`}>
              <View style={styles.linhaResumo}>
                <IconeMeio meio={r.meio} cor={colors.onSurfaceVariant} />
                <Txt variant="bodyMedium" style={styles.flex} numberOfLines={1}>
                  {r.rotulo}
                  {r.meio ? ` · ${rotuloDoMeio(r.meio).toLowerCase()}` : ''}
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

        {trechos.length > 0 && (
          <>
            <SectionLabel>Por trecho</SectionLabel>
            <Card padded={false}>
              {trechos.map((t, i) => (
                <View key={`${t.nome}|${t.meio ?? ''}`} style={[styles.registro, i > 0 && styles.divisor]}>
                  <IconeMeio meio={t.meio} cor={colors.onSurfaceVariant} />
                  <View style={styles.flex}>
                    <Txt variant="body" numberOfLines={1}>
                      {t.nome}
                    </Txt>
                    <Txt variant="caption" color={colors.onSurfaceMuted}>
                      {t.meio ? `${rotuloDoMeio(t.meio)} · ` : ''}
                      {t.vezes === 1 ? '1 vez' : `${t.vezes} vezes · melhor ${formatarDuracao(t.melhor)}`}
                    </Txt>
                  </View>
                  <Txt variant="numeric" style={{ marginRight: spacing.lg }}>
                    {formatarDuracao(t.media)}
                  </Txt>
                </View>
              ))}
            </Card>
          </>
        )}

        {registros.length > 0 && (
          <>
            <SectionLabel>Últimas medições</SectionLabel>
            <Card padded={false}>
              {registros.slice(0, 15).map((r, i) => (
                <Pressable
                  key={r.id}
                  onPress={() => setEditando(r)}
                  style={[styles.registro, i > 0 && styles.divisor]}
                  accessibilityRole="button"
                  accessibilityLabel={`Editar medição ${r.label}`}
                >
                  <IconeMeio meio={r.mode} cor={colors.onSurfaceVariant} />
                  <View style={styles.flex}>
                    <Txt variant="body" numberOfLines={1}>
                      {r.label}
                    </Txt>
                    <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
                      {shortStamp(r.startedAt)} ·{' '}
                      {new Date(r.startedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      {(r.segments?.length ?? 0) > 1
                        ? ` · via ${r.segments!.filter((t) => t.ate).map((t) => t.ate).join(', ')}`
                        : ''}
                    </Txt>
                  </View>
                  <Txt variant="numeric">{formatarDuracao(duracaoEmMs(r))}</Txt>
                  <View style={styles.seta}>
                    <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceMuted} />
                  </View>
                </Pressable>
              ))}
            </Card>
          </>
        )}
      </Screen>

      <EscolherLugar
        visivel={escolhendo !== null}
        titulo={escolhendo === 'de' ? 'De onde você sai?' : 'Pra onde vai?'}
        lugares={lugares}
        atual={escolhendo === 'de' ? deReal : para}
        onFechar={() => setEscolhendo(null)}
        onNovo={() => {
          setEscolhendo(null);
          navigation.navigate('Lugares');
        }}
        onEscolher={(nome) => {
          if (escolhendo === 'de') escolherNome(`${nome} → ${mesmoNome(para, nome) ? '' : para}`.trim());
          else escolherNome(`${deReal && !mesmoNome(deReal, nome) ? `${deReal} ` : ''}→ ${nome}`);
          setEscolhendo(null);
        }}
      />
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
        campos={editando ? camposDe(editando) : null}
        onFechar={() => setEditando(null)}
        onSalvar={salvarEdicao}
        onExcluir={editando ? () => apagar(editando) : undefined}
        rotuloExcluir="Apagar medição"
      />
    </>
  );
}

// A folha de "Marcar ponto": nome do ponto (com os já usados nesta rota) e
// como você segue daqui pra frente.
/** Um campo "Saindo de / Indo para": mostra o lugar e o setor dele. */
function CampoDeLugar({
  rotulo,
  valor,
  setor,
  onPress,
  colors,
}: {
  rotulo: string;
  valor: string;
  setor: string;
  onPress: () => void;
  colors: Paleta;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${rotulo}: ${valor || 'escolher'}`}
      style={({ pressed }) => [estilosDoCampo.campo, { backgroundColor: pressed ? colors.surfaceHighest : colors.surfaceHigh }]}
    >
      <Txt variant="caption" color={colors.onSurfaceMuted}>
        {rotulo}
      </Txt>
      <View style={estilosDoCampo.linha}>
        <Txt variant="bodyMedium" color={valor ? colors.onSurface : colors.onSurfaceMuted} style={{ flex: 1 }} numberOfLines={1}>
          {valor || 'Escolher lugar'}
        </Txt>
        {!!valor && setor && !mesmoNome(setor, valor) && (
          <Txt variant="caption" color={colors.onSurfaceMuted}>
            {setor}
          </Txt>
        )}
        <Ionicons name="chevron-down" size={16} color={colors.onSurfaceMuted} />
      </View>
    </Pressable>
  );
}

const estilosDoCampo = StyleSheet.create({
  campo: { borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: touch.min + 8, justifyContent: 'center' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});

/**
 * Card de uma rota de ida e volta ("Casa ⇄ Faculdade"). Tocar abre o
 * histórico: o card se expande até virar o cabeçalho da tela (RotaScreen) —
 * por isso ele mede onde está na tela antes de abrir.
 */
function CardDeRota({
  rota,
  colors,
  onAbrir,
}: {
  rota: MacroRota;
  colors: Paleta;
  onAbrir: (origem: { x: number; y: number; largura: number; altura: number } | null) => void;
}) {
  const ref = useRef<View>(null);
  const abrir = () => {
    const v = ref.current;
    if (!v) return onAbrir(null);
    v.measureInWindow((x, y, largura, altura) =>
      onAbrir(largura > 0 && altura > 0 ? { x, y, largura, altura } : null),
    );
  };
  const vezes = rota.historico.length;
  return (
    <Pressable
      onPress={abrir}
      accessibilityRole="button"
      accessibilityLabel={`${rota.a} e ${rota.b}: ver o histórico`}
      style={({ pressed }) => pressed && { opacity: 0.85 }}
    >
      <View ref={ref} collapsable={false}>
        <Card>
          <View style={estilosDaRota.topo}>
            <Txt variant="bodyMedium" style={{ flex: 1 }} numberOfLines={1}>
              {rota.a} ⇄ {rota.b}
            </Txt>
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              {vezes === 1 ? '1 medição' : `${vezes} medições`}
            </Txt>
            <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceMuted} />
          </View>
          <View style={estilosDaRota.sentidos}>
            {([
              ['Ida', rota.ida],
              ['Volta', rota.volta],
            ] as const).map(([titulo, sentido], i) => (
              <React.Fragment key={titulo}>
                {i > 0 && <View style={[estilosDaRota.divisor, { backgroundColor: colors.outlineVariant }]} />}
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={estilosDaRota.titulo}>
                    <Txt variant="caption" color={colors.onSurfaceMuted}>
                      {titulo.toUpperCase()}
                    </Txt>
                    <IconeMeio meio={sentido?.meio} cor={colors.onSurfaceVariant} />
                  </View>
                  <Txt variant="numeric" color={sentido ? colors.onSurface : colors.onSurfaceMuted}>
                    {sentido ? formatarDuracao(sentido.media) : '--:--:--'}
                  </Txt>
                  <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
                    {sentido ? `média de ${sentido.vezes}` : 'sem medição'}
                  </Txt>
                </View>
              </React.Fragment>
            ))}
          </View>
        </Card>
      </View>
    </Pressable>
  );
}

const estilosDaRota = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  sentidos: { flexDirection: 'row', gap: spacing.md },
  titulo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  divisor: { width: StyleSheet.hairlineWidth },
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
    grupoDeRotas: { gap: spacing.md },
    dePara: { marginTop: spacing.md, gap: spacing.xs },
    inverter: { position: 'absolute', right: spacing.xxl + spacing.lg, top: touch.min - 6, zIndex: 1, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceContainer },
    linkLugares: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: touch.min, marginTop: spacing.sm },
    linhaResumo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 2 },
    marcas: {
      marginTop: spacing.md,
      paddingTop: spacing.sm,
      gap: spacing.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.outlineVariant,
    },
    marca: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    registro: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingLeft: spacing.lg,
      minHeight: touch.min + spacing.md,
    },
    divisor: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
    seta: { width: touch.min - 8, height: touch.min, alignItems: 'center', justifyContent: 'center' },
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

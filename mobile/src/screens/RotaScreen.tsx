import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card, EditarValor, Loading, MapaDeTrajetos, SectionLabel, Txt, type MarcadorNoMapa } from '../components';
import { useResource } from '../data/useResource';
import { deleteTiming, getLugares, getTimings, getTrajetos, updateTiming } from '../data/api';
import { duracaoEmMs, formatarDuracao, resumirTrechos, rotuloDoMeio, type Meio, type Registro } from '../lib/contador';
import { camposDaMedicao, mudancaDaMedicao } from '../lib/edicaoDeMedicao';
import { ehIda, lugarPorNome, macroRotas, type Lugar, type Sentido } from '../lib/lugares';
import type { Ponto } from '../lib/trajeto';
import { SAIDA, SEM_SOMBRA_CINZA } from '../lib/movimento';
import { radius, spacing, useCores } from '../theme';
import { SOMBRA_CARTAO } from '../theme/sombra';
import type { Paleta } from '../theme/paletas';
import type { RootStackParamList } from '../navigation/types';

// O histórico de uma rota de ida e volta ("Casa ⇄ Faculdade").
//
// CARD QUE VIRA TELA (a animação da prévia): o card tocado no Contador se
// expande até virar o cabeçalho desta tela (560 ms, saída); o texto some e
// volta depois de 45% do caminho; o conteúdo de baixo entra 260 ms depois,
// subindo 14 px. Voltar faz o caminho inverso (480 ms) até o lugar do card.
// Tudo no motor nativo: o bloco do cabeçalho é escalado/deslocado a partir
// do retângulo do card (sem Reanimated, que o app não tem).

const ICONE: Record<Meio, keyof typeof MaterialCommunityIcons.glyphMap> = {
  a_pe: 'walk',
  bicicleta: 'bicycle',
  moto: 'motorbike',
  carro: 'car',
  onibus: 'bus',
  trem: 'train',
};
const ALTURA_DO_CABECALHO = 232;

export function RotaScreen() {
  const colors = useCores();
  const s = useMemo(() => criarEstilos(colors), [colors]);
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Rota'>>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { data: registros, primeiraCarga, setData, mutate } = useResource<Registro[]>(getTimings, []);
  // Trechos e medições desta rota moram aqui (saíram do Contador, pedido do dono).
  const [editando, setEditando] = useState<Registro | null>(null);
  const rota = useMemo(() => macroRotas(registros).find((r) => r.id === params.id), [registros, params.id]);
  const trechos = useMemo(() => resumirTrechos(rota?.historico ?? []), [rota]);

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
  const { data: lugares } = useResource<Lugar[]>(getLugares, []);

  // Os caminhos gravados pelo GPS (só das medições que têm) — pro mapa.
  const ids = useMemo(() => (rota?.historico ?? []).map((r) => r.id).join(','), [rota]);
  const [trajetos, setTrajetos] = useState<{ id: number; pontos: Ponto[] }[] | null>(null);
  const [destaque, setDestaque] = useState<number | null>(null);
  useEffect(() => {
    if (!ids) return;
    let vivo = true;
    getTrajetos(ids.split(',').map(Number))
      .then((lista) => {
        if (!vivo) return;
        const t = lista.map((x) => ({ id: x.id, pontos: x.path }));
        // Abre sem destaque: o que aparece primeiro é o mapa de calor.
        // Tocar numa viagem do histórico pinta ela de laranja.
        setTrajetos(t);
      })
      .catch(() => vivo && setTrajetos([]));
    return () => {
      vivo = false;
    };
  }, [ids]);
  const marcadores = useMemo<MarcadorNoMapa[]>(
    () =>
      rota
        ? // A ida sai de A (bolinha) e chega em B (alfinete), como no Maps.
          ([
            [rota.a, 'inicio'],
            [rota.b, 'fim'],
          ] as const).flatMap(([n, tipo]) => {
            const l = lugarPorNome(lugares, n);
            return l ? [{ ponto: [l.lat, l.lng] as Ponto, nome: l.nome, tipo }] : [];
          })
        : [],
    [rota, lugares],
  );
  const comCaminho = new Set((trajetos ?? []).map((t) => t.id));

  // O cabeçalho final e o card de onde ele nasce.
  type Retangulo = { x: number; y: number; largura: number; altura: number };
  const destino: Retangulo = { x: spacing.lg, y: insets.top + spacing.sm, largura: width - spacing.lg * 2, altura: ALTURA_DO_CABECALHO };
  const origem = params.origem ?? { ...destino, x: destino.x + 12, y: destino.y + 24, largura: destino.largura - 24, altura: destino.altura * 0.6 };

  const p = useRef(new Animated.Value(0)).current; // 0 = card, 1 = tela
  const conteudo = useRef(new Animated.Value(0)).current;
  const saindo = useRef(false);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(p, { toValue: 1, duration: 560, easing: SAIDA, useNativeDriver: true }),
      Animated.timing(conteudo, { toValue: 1, duration: 360, delay: 260, easing: SAIDA, useNativeDriver: true }),
    ]).start();
  }, [p, conteudo]);

  // Voltar (seta, gesto ou botão do Android) encolhe até o card antes de sair.
  useEffect(
    () =>
      navigation.addListener('beforeRemove', (e) => {
        if (saindo.current) return;
        e.preventDefault();
        saindo.current = true;
        Animated.parallel([
          Animated.timing(conteudo, { toValue: 0, duration: 160, useNativeDriver: true }),
          Animated.timing(p, { toValue: 0, duration: 480, easing: SAIDA, useNativeDriver: true }),
        ]).start(() => navigation.dispatch(e.data.action));
      }),
    [navigation, p, conteudo],
  );
  const voltar = useCallback(() => navigation.goBack(), [navigation]);

  const centro = (r: Retangulo) => ({ x: r.x + r.largura / 2, y: r.y + r.altura / 2 });
  const [co, cd] = [centro(origem), centro(destino)];
  // Some no finzinho da volta: o card de verdade reaparece por baixo. Fica
  // numa camada à parte do bloco (que tem sombra) — veja SEM_SOMBRA_CINZA.
  const opacidadeDoBloco = p.interpolate({ inputRange: [0, 0.08, 1], outputRange: [0, 1, 1] });
  const bloco = {
    transform: [
      { translateX: p.interpolate({ inputRange: [0, 1], outputRange: [co.x - cd.x, 0] }) },
      { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [co.y - cd.y, 0] }) },
      { scaleX: p.interpolate({ inputRange: [0, 1], outputRange: [origem.largura / destino.largura, 1] }) },
      { scaleY: p.interpolate({ inputRange: [0, 1], outputRange: [origem.altura / destino.altura, 1] }) },
    ],
  };
  // O texto some com o card e reaparece depois de 45% do caminho.
  const textoDoCabecalho = p.interpolate({ inputRange: [0, 0.45, 0.75, 1], outputRange: [0, 0, 1, 1] });

  const max = Math.max(1, ...(rota?.historico ?? []).map(duracaoEmMs));

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface, opacity: p.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }) }]}
      />

      {/* O conteúdo: entra 260 ms depois, subindo 14 px. */}
      <Animated.View
        {...SEM_SOMBRA_CINZA}
        style={[
          StyleSheet.absoluteFill,
          { opacity: conteudo, transform: [{ translateY: conteudo.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] },
        ]}
      >
        <ScrollView
          contentContainerStyle={{
            paddingTop: destino.y + destino.altura + spacing.lg,
            paddingHorizontal: spacing.lg,
            paddingBottom: insets.bottom + spacing.xxl,
            gap: spacing.md,
          }}
          showsVerticalScrollIndicator={false}
        >
          {primeiraCarga ? (
            <Loading />
          ) : !rota ? (
            <Txt variant="body" color={colors.onSurfaceMuted}>
              Essa rota não tem medições.
            </Txt>
          ) : (
            <>
              <SectionLabel>Caminhos</SectionLabel>
              {trajetos === null ? (
                <Loading />
              ) : trajetos.length ? (
                <>
                  <MapaDeTrajetos trajetos={trajetos} destaque={destaque} marcadores={marcadores} />
                  <View style={s.legenda}>
                    <View style={[s.amostra, { backgroundColor: colors.onSurface }]} />
                    <Txt variant="caption" color={colors.onSurfaceMuted}>
                      mais escuro = feito mais vezes
                    </Txt>
                    {destaque !== null ? (
                      <>
                        <View style={[s.amostra, { backgroundColor: colors.primary, marginLeft: spacing.md }]} />
                        <Txt variant="caption" color={colors.onSurfaceMuted} style={{ flex: 1 }}>
                          a viagem escolhida
                        </Txt>
                      </>
                    ) : null}
                  </View>
                </>
              ) : (
                <Card>
                  <Txt variant="callout" color={colors.onSurfaceMuted}>
                    Nenhum caminho gravado ainda. Com o GPS ligado, cada medição nova desenha o trajeto aqui no mapa.
                  </Txt>
                </Card>
              )}

              {trechos.length > 0 && (
                <>
                  <SectionLabel>Por trecho</SectionLabel>
                  <Card padded={false}>
                    {trechos.map((t, i) => (
                      <View key={`${t.nome}|${t.meio ?? ''}`} style={[s.trecho, i > 0 && s.divisor]}>
                        <View style={s.icone}>
                          {t.meio && <MaterialCommunityIcons name={ICONE[t.meio]} size={18} color={colors.onSurfaceVariant} />}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Txt variant="body" numberOfLines={1}>
                            {t.nome}
                          </Txt>
                          <Txt variant="caption" color={colors.onSurfaceMuted}>
                            {t.vezes === 1 ? '1 vez' : `${t.vezes} vezes · melhor ${formatarDuracao(t.melhor)}`}
                          </Txt>
                        </View>
                        <Txt variant="numeric">{formatarDuracao(t.media)}</Txt>
                      </View>
                    ))}
                  </Card>
                </>
              )}

              <SectionLabel>Medições</SectionLabel>
              <Card padded={false}>
                {rota.historico.map((r, i) => {
                  const ida = ehIda(rota, r);
                  const ms = duracaoEmMs(r);
                  return (
                    <Pressable
                      key={r.id}
                      style={[s.linha, i > 0 && s.divisor, destaque === r.id && { backgroundColor: colors.surfaceHigh }]}
                      onPress={() => (comCaminho.has(r.id) ? setDestaque(destaque === r.id ? null : r.id) : setEditando(r))}
                      accessibilityRole="button"
                      accessibilityLabel={comCaminho.has(r.id) ? 'Ver essa viagem no mapa' : 'Editar medição'}
                    >
                      <View style={s.icone}>
                        {r.mode ? (
                          <MaterialCommunityIcons name={ICONE[r.mode]} size={18} color={colors.onSurfaceVariant} />
                        ) : (
                          <Ionicons name="time-outline" size={18} color={colors.onSurfaceVariant} />
                        )}
                      </View>
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={s.linhaTopo}>
                          <View style={s.titulo}>
                            <Txt variant="body">{ida ? 'Ida' : 'Volta'}</Txt>
                            {comCaminho.has(r.id) && (
                              <Ionicons
                                name="map-outline"
                                size={14}
                                color={destaque === r.id ? colors.primaryText : colors.onSurfaceMuted}
                              />
                            )}
                          </View>
                          <Txt variant="numeric">{formatarDuracao(ms)}</Txt>
                        </View>
                        <Txt variant="caption" color={colors.onSurfaceMuted}>
                          {new Date(r.startedAt).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })} ·{' '}
                          {new Date(r.startedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                          {r.mode ? ` · ${rotuloDoMeio(r.mode)}` : ''}
                          {(r.segments?.length ?? 0) > 1 ? ` · via ${r.segments!.filter((t) => t.ate).map((t) => t.ate).join(', ')}` : ''}
                        </Txt>
                        {/* Barra neutra: o tamanho de cada viagem perto das outras. */}
                        <View style={s.trilho}>
                          <View style={[s.barra, { width: `${Math.max(4, (ms / max) * 100)}%` }]} />
                        </View>
                      </View>
                      <Pressable
                        onPress={() => setEditando(r)}
                        hitSlop={8}
                        style={s.editar}
                        accessibilityRole="button"
                        accessibilityLabel="Editar medição"
                      >
                        <Ionicons name="pencil" size={16} color={colors.onSurfaceMuted} />
                      </Pressable>
                    </Pressable>
                  );
                })}
              </Card>
            </>
          )}
        </ScrollView>
      </Animated.View>

      {/* O card que vira cabeçalho. */}
      <Animated.View {...SEM_SOMBRA_CINZA} pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: opacidadeDoBloco }]}>
        <Animated.View
          style={[s.bloco, { left: destino.x, top: destino.y, width: destino.largura, height: destino.altura }, bloco]}
        />
      </Animated.View>
      <Animated.View
        style={[s.cabecalho, { left: destino.x, top: destino.y, width: destino.largura, height: destino.altura, opacity: textoDoCabecalho }]}
      >
        <View style={s.topo}>
          <Pressable onPress={voltar} hitSlop={8} style={s.voltar} accessibilityRole="button" accessibilityLabel="Voltar">
            <Ionicons name="arrow-back" size={22} color={colors.primary} />
          </Pressable>
          <Txt variant="title" color={colors.primary} style={{ flex: 1 }} numberOfLines={1}>
            {rota ? `${rota.a} ⇄ ${rota.b}` : 'Rota'}
          </Txt>
        </View>
        <View style={s.sentidos}>
          <BlocoSentido titulo="Ida" sentido={rota?.ida ?? null} colors={colors} />
          <View style={s.divisorV} />
          <BlocoSentido titulo="Volta" sentido={rota?.volta ?? null} colors={colors} />
        </View>
      </Animated.View>

      <EditarValor
        key={editando ? `m${editando.id}` : 'fechado'}
        titulo="Editar medição"
        campos={editando ? camposDaMedicao(editando) : null}
        onFechar={() => setEditando(null)}
        onSalvar={salvarEdicao}
        onExcluir={editando ? () => apagar(editando) : undefined}
        rotuloExcluir="Apagar medição"
      />
    </View>
  );
}

function BlocoSentido({ titulo, sentido, colors }: { titulo: string; sentido: Sentido | null; colors: Paleta }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Txt variant="caption" color={colors.onSurfaceMuted}>
        {titulo.toUpperCase()}
      </Txt>
      <Txt variant="caption" color={colors.onSurfaceVariant} numberOfLines={1}>
        {sentido?.nome ?? 'sem medição'}
      </Txt>
      <Txt variant="numericLarge">{sentido ? formatarDuracao(sentido.media) : '--:--:--'}</Txt>
      {sentido && (
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          média de {sentido.vezes}
          {'\n'}melhor {formatarDuracao(sentido.melhor)}
        </Txt>
      )}
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    bloco: { position: 'absolute', backgroundColor: colors.surfaceContainer, borderRadius: radius.xl, ...SOMBRA_CARTAO },
    cabecalho: { position: 'absolute', padding: spacing.lg, gap: spacing.lg, elevation: 3 },
    topo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    voltar: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -spacing.sm },
    sentidos: { flexDirection: 'row', gap: spacing.md },
    divisorV: { width: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant },
    linha: { flexDirection: 'row', gap: spacing.md, padding: spacing.lg },
    linhaTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    divisor: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
    icone: { width: 24, alignItems: 'center', paddingTop: 2 },
    trilho: { height: 4, borderRadius: 2, backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
    titulo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    legenda: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -spacing.xs },
    amostra: { width: 14, height: 4, borderRadius: 2 },
    trecho: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
    editar: { width: 32, alignItems: 'center', justifyContent: 'center', marginRight: -spacing.sm },
    barra: { height: 4, borderRadius: 2, backgroundColor: colors.onSurfaceMuted },
  });

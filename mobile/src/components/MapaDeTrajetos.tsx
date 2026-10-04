import { API_URL } from '../data/endereco';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, PanResponder, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Path, Polyline } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { doToque, enquadrar, mapaDeCalor, metrosPorPixel, naTela, tilesDaVista, TAMANHO_DO_TILE, type Vista } from '../lib/mapa';
import type { Ponto } from '../lib/trajeto';
import { radius, touch, useCores } from '../theme';
import { misturarCores } from '../theme/tonal';

// Mapa de verdade, com cara de Google Maps: ruas, parques, rios e nomes
// (OpenStreetMap, servido pelo nosso servidor com cache; no tema escuro, o escuro
// dela). Arrasta pra mover, +/− pra aproximar. Sem SDK de mapa: os tiles são
// imagens lado a lado e as linhas um SVG desenhado a cada mudança de vista —
// nunca quadro a quadro (lição da gota): durante o arrasto só a camada inteira
// é deslocada.
//
// Os caminhos viram MAPA DE CALOR (lib/mapa.ts): a rua feita mais vezes fica
// mais escura e mais grossa, e viagens pela mesma rua viram uma linha só. A
// viagem escolhida no histórico aparece por cima em laranja.

export interface MarcadorNoMapa {
  ponto: Ponto;
  nome: string;
  /** Início = bolinha vazada; fim (ou sem tipo) = alfinete, como no Maps. */
  tipo?: 'inicio' | 'fim';
}

interface Props {
  trajetos: { id: number; pontos: Ponto[] }[];
  /** A viagem em destaque (laranja). */
  destaque?: number | null;
  marcadores?: MarcadorNoMapa[];
  altura?: number;
  /**
   * Tocar no mapa escolhe aquele ponto (ex.: a casa certa numa rua que o
   * mapa só conhece inteira). Com isso, mover o alfinete não reenquadra.
   */
  aoTocar?: (p: Ponto) => void;
}

// Folga desenhada em volta da caixa: ao arrastar, já tem mapa ali.
const FOLGA = TAMANHO_DO_TILE;
const ZOOM_MIN = 3;
const ZOOM_MAX = 19;

// Pelo nosso servidor (OpenStreetMap com cache): a CARTO passou a exigir chave.
const tileUrl = (z: number, x: number, y: number) => `${API_URL}/api/mapa/${z}/${x}/${y}`;

export function MapaDeTrajetos({ trajetos, destaque = null, marcadores = [], altura = 240, aoTocar }: Props) {
  const colors = useCores();
  const [largura, setLargura] = useState(0);
  const escuro = colors.esquema === 'dark';

  // Assinatura dos dados: quem chama pode passar listas novas a cada render.
  const assinatura = JSON.stringify([trajetos.map((t) => [t.id, t.pontos.length]), marcadores.map((m) => m.ponto)]);
  const automatica = useMemo(
    () => enquadrar([...trajetos.flatMap((t) => t.pontos), ...marcadores.map((m) => m.ponto)], largura, altura, { margem: 0.2 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assinatura, largura, altura],
  );
  // O que a pessoa mexeu (arrastou/aproximou). Dados novos: volta ao enquadramento.
  const [mexida, setMexida] = useState<Pick<Vista, 'cx' | 'cy' | 'zoom'> | null>(null);
  // Escolhendo um ponto, mover o alfinete não pode tirar o zoom de quem aproximou.
  const reenquadra = aoTocar ? JSON.stringify(trajetos.map((t) => [t.id, t.pontos.length])) : assinatura;
  useEffect(() => setMexida(null), [reenquadra]);
  const vista: Vista | null = automatica && (mexida ? { ...automatica, ...mexida } : automatica);

  // A camada desenhada é maior que a caixa (FOLGA em volta).
  const grande: Vista | null = vista && { ...vista, largura: vista.largura + FOLGA * 2, altura: vista.altura + FOLGA * 2 };

  // ---------------------------------------------------------------- arrasto
  const arrasto = useRef(new Animated.ValueXY()).current;
  const vistaAtual = useRef(vista);
  vistaAtual.current = vista;
  const caixa = useRef<View>(null);
  const tocar = useRef(aoTocar);
  tocar.current = aoTocar;
  const gesto = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !!tocar.current,
        onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 6,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, g) => arrasto.setValue({ x: g.dx, y: g.dy }),
        onPanResponderRelease: (e, g) => {
          const v = vistaAtual.current;
          if (!v) return;
          if (Math.abs(g.dx) + Math.abs(g.dy) <= 6) {
            // Toque (sem arrastar): o ponto embaixo do dedo.
            arrasto.setValue({ x: 0, y: 0 });
            // A vista fica parada: quem anda é o alfinete.
            setMexida({ cx: v.cx, cy: v.cy, zoom: v.zoom });
            const aviso = tocar.current;
            // pageX do toque e pageX da caixa: as duas medidas na mesma régua.
            const { pageX, pageY } = e.nativeEvent;
            if (aviso) caixa.current?.measure((_x, _y, _l, _a, px, py) => aviso(doToque(v, pageX - px, pageY - py)));
            return;
          }
          const escala = TAMANHO_DO_TILE * 2 ** v.zoom;
          setMexida({ cx: v.cx - g.dx / escala, cy: v.cy - g.dy / escala, zoom: v.zoom });
        },
      }),
    [arrasto],
  );
  // Vista nova desenhada: a camada volta pro lugar (sem pulo).
  useLayoutEffect(() => {
    arrasto.setValue({ x: 0, y: 0 });
  }, [vista?.cx, vista?.cy, vista?.zoom, arrasto]);

  const zoom = (passo: number) =>
    vista && setMexida({ cx: vista.cx, cy: vista.cy, zoom: Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round(vista.zoom) + passo)) });

  // O raio que junta viagens: ~5 px na tela, e nunca menos de 15 m (o erro
  // normal do GPS) — assim a mesma rua não vira duas linhas paralelas.
  const mpp = vista ? metrosPorPixel(vista) : 0;
  const calor = useMemo(
    () => (mpp ? mapaDeCalor(trajetos.map((t) => t.pontos), Math.max(15, mpp * 5)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assinatura, Math.round(mpp * 100)],
  );
  const maximo = Math.max(1, ...calor.map((c) => c.vezes));
  // Pouco feito = cinza; muito feito = quase preto (no escuro, quase branco).
  const corDe = (vezes: number) =>
    maximo === 1 ? colors.onSurfaceVariant : misturarCores(colors.outline, colors.onSurface, (vezes - 1) / (maximo - 1));
  const larguraDe = (vezes: number) => 3.5 + (2.5 * (vezes - 1)) / Math.max(1, maximo - 1);

  const pontos = (lista: Ponto[]) =>
    lista
      .map((p) => {
        const { x, y } = naTela(grande!, p);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  const escolhido = trajetos.find((t) => t.id === destaque);
  const borda = escuro ? colors.surface : '#FFFFFF';

  return (
    <View
      ref={caixa}
      collapsable={false}
      style={[styles.caixa, { height: altura, backgroundColor: colors.surfaceHigh }]}
      onLayout={(e: LayoutChangeEvent) => setLargura(Math.round(e.nativeEvent.layout.width))}
      accessibilityLabel="Mapa dos caminhos. Arraste pra mover."
      {...gesto.panHandlers}
    >
      {grande && (
        <Animated.View
          style={{
            position: 'absolute',
            left: -FOLGA,
            top: -FOLGA,
            width: grande.largura,
            height: grande.altura,
            transform: arrasto.getTranslateTransform(),
          }}
        >
          {tilesDaVista(grande).map((t) => (
            <Image
              key={t.chave}
              source={{ uri: tileUrl(t.z, t.x, t.y) }}
              fadeDuration={0}
              style={{ position: 'absolute', left: t.left, top: t.top, width: t.tamanho + 0.5, height: t.tamanho + 0.5 }}
            />
          ))}
          <Svg width={grande.largura} height={grande.altura} style={StyleSheet.absoluteFill} pointerEvents="none">
            {/* Borda clara por baixo de tudo, como as rotas do Maps. */}
            {calor.map((c, i) => (
              <Polyline key={`b${i}`} points={pontos(c.pontos)} fill="none" stroke={borda} strokeWidth={larguraDe(c.vezes) + 3} strokeLinecap="round" strokeLinejoin="round" />
            ))}
            {calor.map((c, i) => (
              <Polyline key={`l${i}`} points={pontos(c.pontos)} fill="none" stroke={corDe(c.vezes)} strokeWidth={larguraDe(c.vezes)} strokeLinecap="round" strokeLinejoin="round" />
            ))}
            {escolhido && (
              <>
                <Polyline points={pontos(escolhido.pontos)} fill="none" stroke={borda} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
                <Polyline points={pontos(escolhido.pontos)} fill="none" stroke={colors.primary} strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
              </>
            )}
            {marcadores.map((m) => {
              const { x, y } = naTela(grande, m.ponto);
              if (m.tipo === 'inicio') {
                return <Circle key={m.nome} cx={x} cy={y} r={6} fill={borda} stroke={colors.onSurface} strokeWidth={3} />;
              }
              // Alfinete: a ponta fica exatamente no lugar.
              return (
                <React.Fragment key={m.nome}>
                  <Path
                    d={`M ${x} ${y} C ${x - 3} ${y - 9} ${x - 11} ${y - 13} ${x - 11} ${y - 22} A 11 11 0 1 1 ${x + 11} ${y - 22} C ${x + 11} ${y - 13} ${x + 3} ${y - 9} ${x} ${y} Z`}
                    fill={colors.onSurface}
                    stroke={borda}
                    strokeWidth={2}
                  />
                  <Circle cx={x} cy={y - 22} r={4} fill={borda} />
                </React.Fragment>
              );
            })}
          </Svg>
        </Animated.View>
      )}

      {/* Aproximar / afastar / voltar ao enquadramento. */}
      {vista && (
        <View style={styles.botoes}>
          {mexida && <BotaoDoMapa icone="scan-outline" rotulo="Mostrar tudo" onPress={() => setMexida(null)} colors={colors} />}
          <BotaoDoMapa icone="add" rotulo="Aproximar" onPress={() => zoom(1)} colors={colors} />
          <BotaoDoMapa icone="remove" rotulo="Afastar" onPress={() => zoom(-1)} colors={colors} />
        </View>
      )}

      {/* Crédito exigido pelo OpenStreetMap. */}
      <View style={[styles.credito, { backgroundColor: colors.surface }]}>
        <Txt variant="tabLabel" color={colors.onSurfaceMuted}>
          © OpenStreetMap
        </Txt>
      </View>
    </View>
  );
}

function BotaoDoMapa({
  icone,
  rotulo,
  onPress,
  colors,
}: {
  icone: keyof typeof Ionicons.glyphMap;
  rotulo: string;
  onPress: () => void;
  colors: ReturnType<typeof useCores>;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      style={({ pressed }) => [styles.botao, { backgroundColor: pressed ? colors.surfaceHigh : colors.surface }]}
    >
      <Ionicons name={icone} size={20} color={colors.onSurfaceVariant} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  caixa: { borderRadius: radius.xl, overflow: 'hidden' },
  botoes: { position: 'absolute', right: 8, top: 8, gap: 6 },
  botao: {
    width: touch.min - 8,
    height: touch.min - 8,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#0B1020',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  credito: { position: 'absolute', right: 0, bottom: 0, paddingHorizontal: 6, paddingVertical: 1, borderTopLeftRadius: 6, opacity: 0.85 },
});

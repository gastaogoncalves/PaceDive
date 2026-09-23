import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { Txt } from './Txt';
import { spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Peças de gráfico, desenhadas em SVG.
//
// A linguagem visual vem das referências que o Gastão mandou: área preenchida
// com gradiente que some pra baixo, curva suave em vez de zigue-zague, e o
// valor em destaque numa bolha em cima do ponto — em vez de número em toda
// marca, que polui.
//
// O que NÃO foi copiado das referências: o arco-íris. Lá cada gráfico tem sua
// cor porque são ilustrações sem dado real. Aqui a cor é informação — entrou,
// saiu, líquido — e o par roxo/âmbar é o que passou na verificação de
// daltonismo (ΔE 24,7; verde/vermelho dá 4,8 e some).

export const COR_ENTRADA = '#9B78E0';
export const COR_SAIDA = '#C77733';

export interface Ponto {
  /** O que aparece embaixo: "set", "12", "seg". */
  rotulo: string;
  valor: number;
  /** Projeção: desenhada vazada, pra não ter o peso de fato consumado. */
  previsto?: boolean;
}

/**
 * Curva suave por Catmull-Rom convertida em Bézier.
 *
 * Ligar os pontos com retas faria o gráfico parecer serrote e sugerir precisão
 * que o dado não tem — entre o dia 3 e o dia 8 não existe medição, e a reta
 * afirma que existe. A curva mostra tendência, que é o que a série é.
 *
 * `tensao` 0 dá curva bem solta; 1 aproxima da reta.
 */
function caminhoSuave(pontos: { x: number; y: number }[], tensao = 0.5): string {
  if (pontos.length === 0) return '';
  if (pontos.length === 1) return `M ${pontos[0].x} ${pontos[0].y}`;

  let d = `M ${pontos[0].x} ${pontos[0].y}`;
  for (let i = 0; i < pontos.length - 1; i++) {
    const p0 = pontos[i - 1] ?? pontos[i];
    const p1 = pontos[i];
    const p2 = pontos[i + 1];
    const p3 = pontos[i + 2] ?? p2;

    const c1x = p1.x + ((p2.x - p0.x) / 6) * tensao;
    const c1y = p1.y + ((p2.y - p0.y) / 6) * tensao;
    const c2x = p2.x - ((p3.x - p1.x) / 6) * tensao;
    const c2y = p2.y - ((p3.y - p1.y) / 6) * tensao;

    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

interface AreaProps {
  pontos: Ponto[];
  cor?: string;
  altura?: number;
  largura: number;
  /** Índice destacado com o ponto maior. */
  destaque?: number;
}

/** Linha com área em gradiente — o desenho principal das referências. */
export function AreaGradiente({
  pontos,
  cor,
  altura = 150,
  largura,
  destaque,
}: AreaProps) {
  const colors = useCores();
  const traco = cor ?? colors.primary;
  const id = useMemo(() => `area${Math.random().toString(36).slice(2, 8)}`, []);

  if (pontos.length === 0 || largura <= 0) return null;

  const TOPO = 26; // espaço pra bolha não ser cortada
  const BASE = 20; // espaço pros rótulos
  const util = altura - TOPO - BASE;

  const maior = Math.max(...pontos.map((p) => p.valor), 1);
  const menor = Math.min(...pontos.map((p) => p.valor), 0);
  const amplitude = maior - menor || 1;

  const passo = pontos.length > 1 ? largura / (pontos.length - 1) : 0;
  const coords = pontos.map((p, i) => ({
    x: pontos.length > 1 ? i * passo : largura / 2,
    y: TOPO + util - ((p.valor - menor) / amplitude) * util,
  }));

  const linha = caminhoSuave(coords);
  const area = `${linha} L ${coords[coords.length - 1].x} ${TOPO + util} L ${coords[0].x} ${TOPO + util} Z`;
  const alvo = destaque ?? pontos.length - 1;

  return (
    <Svg width={largura} height={altura}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={traco} stopOpacity="0.38" />
          <Stop offset="1" stopColor={traco} stopOpacity="0.02" />
        </LinearGradient>
      </Defs>

      <Path d={area} fill={`url(#${id})`} />
      <Path d={linha} stroke={traco} strokeWidth={2.5} fill="none" strokeLinecap="round" />

      {coords.map((c, i) => (
        <Circle
          key={i}
          cx={c.x}
          cy={c.y}
          r={i === alvo ? 5 : 3}
          fill={pontos[i].previsto ? colors.surface : traco}
          stroke={traco}
          strokeWidth={2}
        />
      ))}

      {/* Bolha só no ponto em foco: número em cima de cada marca vira ruído. */}
      {coords[alvo] && (
        <G>
          <Rect
            x={Math.min(Math.max(coords[alvo].x - 26, 0), largura - 52)}
            y={Math.max(coords[alvo].y - 26, 0)}
            width={52}
            height={20}
            rx={10}
            fill={colors.onSurface}
          />
        </G>
      )}
    </Svg>
  );
}

interface BarrasProps {
  pontos: Ponto[];
  largura: number;
  altura?: number;
  cor?: string;
  destaque?: number;
}

/** Barras arredondadas com gradiente, como o bloco "Scens" da referência. */
export function BarrasGradiente({
  pontos,
  largura,
  altura = 160,
  cor,
  destaque,
}: BarrasProps) {
  const colors = useCores();
  const traco = cor ?? colors.primary;
  const id = useMemo(() => `bar${Math.random().toString(36).slice(2, 8)}`, []);

  if (pontos.length === 0 || largura <= 0) return null;

  const BASE = 18;
  const util = altura - BASE;
  const maior = Math.max(...pontos.map((p) => p.valor), 1);

  const vao = 6;
  const larguraBarra = Math.max(6, Math.min(28, (largura - vao * (pontos.length - 1)) / pontos.length));
  const passo = pontos.length > 1 ? (largura - larguraBarra) / (pontos.length - 1) : 0;

  return (
    <Svg width={largura} height={altura}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={traco} stopOpacity="1" />
          <Stop offset="1" stopColor={traco} stopOpacity="0.45" />
        </LinearGradient>
      </Defs>

      {pontos.map((p, i) => {
        const h = Math.max(3, (p.valor / maior) * util);
        const x = pontos.length > 1 ? i * passo : (largura - larguraBarra) / 2;
        const emFoco = destaque === undefined || destaque === i;
        return (
          <Rect
            key={i}
            x={x}
            y={util - h}
            width={larguraBarra}
            height={h}
            rx={Math.min(larguraBarra / 2, 6)}
            fill={p.previsto ? 'transparent' : `url(#${id})`}
            stroke={p.previsto ? traco : undefined}
            strokeWidth={p.previsto ? 1.5 : 0}
            opacity={emFoco ? 1 : 0.35}
          />
        );
      })}
    </Svg>
  );
}

export interface FatiaRosca {
  rotulo: string;
  valor: number;
  cor: string;
}

/**
 * Rosca de participação, como o bloco "Vocibus" da referência.
 *
 * Rosca e não pizza: o buraco no meio dá lugar ao total, que é o número que
 * responde "quanto gastei" antes de "com o quê". E arco é mais fácil de
 * comparar que fatia, porque o olho lê comprimento melhor que ângulo.
 */
export function Rosca({
  fatias,
  tamanho = 180,
  espessura = 26,
  centro,
  rodape,
}: {
  fatias: FatiaRosca[];
  tamanho?: number;
  espessura?: number;
  centro?: string;
  rodape?: string;
}) {
  const colors = useCores();
  const total = fatias.reduce((s, f) => s + f.valor, 0);
  const r = (tamanho - espessura) / 2;
  const c = tamanho / 2;
  const perimetro = 2 * Math.PI * r;

  let acumulado = 0;

  return (
    <View style={{ width: tamanho, height: tamanho }}>
      <Svg width={tamanho} height={tamanho}>
        {/* trilho: mostra o todo mesmo quando uma fatia domina */}
        <Circle cx={c} cy={c} r={r} stroke={colors.surfaceHighest} strokeWidth={espessura} fill="none" />

        {total > 0 &&
          fatias.map((f, i) => {
            const fracao = f.valor / total;
            const comprimento = fracao * perimetro;
            const deslocamento = acumulado * perimetro;
            acumulado += fracao;
            return (
              <Circle
                key={i}
                cx={c}
                cy={c}
                r={r}
                stroke={f.cor}
                strokeWidth={espessura}
                fill="none"
                strokeDasharray={`${Math.max(comprimento - 2, 0)} ${perimetro}`}
                strokeDashoffset={-deslocamento}
                strokeLinecap="butt"
                // -90° põe o início no topo; sem isso a leitura começa na
                // direita, que não é como ninguém lê um relógio.
                transform={`rotate(-90 ${c} ${c})`}
              />
            );
          })}
      </Svg>

      {(centro || rodape) && (
        <View style={styles.centroRosca} pointerEvents="none">
          {centro && <Txt variant="numeric">{centro}</Txt>}
          {rodape && (
            <Txt variant="caption" color={colors.onSurfaceMuted}>
              {rodape}
            </Txt>
          )}
        </View>
      )}
    </View>
  );
}

/** Linha de legenda com bolinha colorida, valor e participação. */
export function LinhaLegenda({
  cor,
  rotulo,
  valor,
  percentual,
}: {
  cor: string;
  rotulo: string;
  valor: string;
  percentual?: number;
}) {
  const colors = useCores();
  return (
    <View style={styles.legenda}>
      <View style={[styles.bolinha, { backgroundColor: cor }]} />
      <Txt variant="bodyMedium" style={styles.legendaNome}>
        {rotulo}
      </Txt>
      {percentual !== undefined && (
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          {Math.round(percentual)}%
        </Txt>
      )}
      <Txt variant="numeric" color={colors.onSurfaceVariant}>
        {valor}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  centroRosca: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legenda: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  bolinha: { width: 10, height: 10, borderRadius: 3 },
  legendaNome: { flex: 1 },
});

export { caminhoSuave };

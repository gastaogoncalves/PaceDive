import React, { useMemo, useRef } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Animated, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { Txt } from './Txt';
import { fontFamily } from '../theme/typography';
import { spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import {
  caminhoSuave,
  colunaArredondada,
  fatiaNoPonto,
  curto,
  escala,
  moedaCurta,
  EIXO_LARGURA,
  FONTE_BALAO,
  FONTE_EIXO,
  RODAPE,
  TOPO,
} from '../lib/escala';

// Peças de gráfico, desenhadas em SVG.
//
// A linguagem visual vem das referências: coluna com gradiente que clareia pra
// baixo, canto de cima arredondado, grade horizontal fininha, número do eixo
// pequeno e apagado, e o valor em foco numa bolha escura com bico apontando
// pra marca.
//
// A versão anterior desenhava as colunas e paravaANTES do que faz um gráfico
// ser gráfico: não tinha eixo, não tinha rótulo e a "bolha" era um retângulo
// vazio, porque nada aqui usava <Text>. Sem número, coluna é enfeite — dá pra
// ver que um dia foi maior que o outro e não dá pra saber quanto.
//
// O que NÃO foi copiado das referências: o arco-íris. Lá cada gráfico tem sua
// cor porque são ilustrações sem dado real. Aqui a cor é informação — entrou,
// saiu, líquido —, e por isso ela nunca é escolhida por gosto. Ver
// `coresDeFluxo` para o par em uso e o que ele custa.

// Reexportadas: as telas importam do módulo de gráfico, e a geometria mudou
// de casa por causa dos testes — não é motivo pra mexer em quem já usava.
export { caminhoSuave, curto, escala, moedaCurta } from '../lib/escala';

/**
 * As duas séries do dinheiro: verde entrou, vermelho saiu.
 *
 * É a convenção de finanças e foi o pedido, e vale registrar o custo: verde e
 * vermelho é o par que some em deuteranopia — medi ΔE 4,8 entre eles, abaixo
 * do piso. Quem não distingue os dois passa a depender do rótulo e da posição
 * ("Entrou" à esquerda, "Saiu" à direita), que continuam lá em todos os
 * lugares onde as cores aparecem.
 *
 * O contraste de cada uma contra o fundo continua garantido: são as mesmas
 * `success` e `danger` da paleta, que já são conferidas no teste.
 */
export const coresDeFluxo = (colors: Paleta) => ({
  /** O que entrou. */
  entrada: colors.success,
  /** O que saiu. */
  saida: colors.danger,
});

export interface Ponto {
  /** O que aparece embaixo: "set", "12", "seg". */
  rotulo: string;
  valor: number;
  /** Projeção: desenhada vazada, pra não ter o peso de fato consumado. */
  previsto?: boolean;
}

/** Grade horizontal: referência pro olho medir altura, sem competir com o dado. */
function Grade({
  marcas,
  y,
  x0,
  x1,
  colors,
}: {
  marcas: number[];
  y: (v: number) => number;
  x0: number;
  x1: number;
  colors: Paleta;
}) {
  return (
    <G>
      {marcas.map((m, i) => (
        <Line
          key={i}
          x1={x0}
          y1={y(m)}
          x2={x1}
          y2={y(m)}
          stroke={colors.outlineVariant}
          strokeWidth={1}
          // A linha do zero é o eixo, e ganha peso. As de cima são só
          // referência.
          opacity={m === 0 ? 0.9 : 0.35}
        />
      ))}
    </G>
  );
}

/**
 * Números do eixo Y, alinhados à direita da faixa.
 *
 * Separados da grade porque ficam FORA da área que rola: num mês de 31 dias o
 * desenho corre na horizontal, e se o número viajasse com ele a escala
 * desapareceria justo quando você rola pra ver o fim do mês.
 */
function NumerosEixo({
  marcas,
  y,
  x,
  colors,
}: {
  marcas: number[];
  y: (v: number) => number;
  x: number;
  colors: Paleta;
}) {
  return (
    <G>
      {marcas.map((m, i) => (
        <SvgText
          key={i}
          x={x}
          y={y(m) - 4}
          fontSize={FONTE_EIXO}
          fontFamily={fontFamily.bodyMedium}
          fill={colors.onSurfaceMuted}
          textAnchor="end"
        >
          {curto(m)}
        </SvgText>
      ))}
    </G>
  );
}

/**
 * Bolha de valor com bico, como nas referências.
 *
 * Só no ponto em foco: número em cima de toda marca vira parede de dígitos.
 * O `x` é grudado nos limites do desenho pra bolha não sair cortada na borda.
 */
function Bolha({
  x,
  y,
  texto,
  largura,
  colors,
}: {
  x: number;
  y: number;
  texto: string;
  largura: number;
  colors: Paleta;
}) {
  const w = Math.max(46, texto.length * 6.6 + 16);
  const h = 22;
  const cx = Math.min(Math.max(x, w / 2 + 1), Math.max(largura - w / 2 - 1, w / 2 + 1));
  const topo = Math.max(y - h - 9, 0);

  return (
    <G>
      <Rect x={cx - w / 2} y={topo} width={w} height={h} rx={8} fill={colors.onSurface} />
      {/* bico: liga a bolha à marca, senão ela flutua sem dizer de quem é */}
      <Path
        d={`M ${cx - 4} ${topo + h} L ${cx} ${topo + h + 5} L ${cx + 4} ${topo + h} Z`}
        fill={colors.onSurface}
      />
      <SvgText
        x={cx}
        y={topo + 15}
        fontSize={FONTE_BALAO}
        fontFamily={fontFamily.bodyBold}
        fill={colors.surface}
        textAnchor="middle"
      >
        {texto}
      </SvgText>
    </G>
  );
}

interface BarrasProps {
  pontos: Ponto[];
  largura: number;
  altura?: number;
  cor?: string;
  /** Índice em foco: ganha bolha com o valor e as outras desbotam. */
  selecionado?: number | null;
  onSelecionar?: (indice: number) => void;
  /** Como escrever o valor da bolha. Padrão: moeda curta. */
  formatar?: (v: number) => string;
  /** Coluna fina demais não é alvo de toque nem dá pra comparar. */
  larguraMinima?: number;
}

/**
 * Colunas com gradiente, eixo e valor — o bloco de barras da referência.
 *
 * Rola na horizontal quando os dias não cabem: 31 colunas em 340px dariam 9px
 * cada, que ninguém toca e ninguém compara. O eixo Y fica FORA da rolagem, num
 * SVG próprio à esquerda, senão os números somem justo quando você rola pra
 * olhar o fim do mês.
 */
export function BarrasGradiente({
  pontos,
  largura,
  altura = 220,
  cor,
  selecionado,
  onSelecionar,
  formatar = moedaCurta,
  larguraMinima = 26,
}: BarrasProps) {
  const colors = useCores();
  const traco = cor ?? colors.primary;
  const id = useMemo(() => `bar${Math.random().toString(36).slice(2, 8)}`, []);
  const rolagem = useRef<ScrollView>(null);

  if (pontos.length === 0 || largura <= 0) return null;

  const esc = escala(
    pontos.map((p) => p.valor),
    altura,
  );

  const areaVisivel = largura - EIXO_LARGURA;
  const vao = 8;
  const fatia = Math.max(larguraMinima + vao, areaVisivel / pontos.length);
  const interna = Math.max(areaVisivel, fatia * pontos.length);
  const larguraBarra = Math.min(fatia - vao, 34);
  const foco = selecionado ?? null;

  return (
    <View style={styles.linhaGrafico}>
      {/* eixo fixo, fora da rolagem */}
      <Svg width={EIXO_LARGURA} height={altura}>
        <NumerosEixo marcas={esc.marcas} y={esc.y} x={EIXO_LARGURA - 6} colors={colors} />
      </Svg>

      <ScrollView
        ref={rolagem}
        horizontal
        showsHorizontalScrollIndicator={false}
        // Começa no fim: o dia de hoje interessa mais que o dia 1º.
        //
        // Via `onContentSizeChange`, e não pela prop `contentOffset`, que é só
        // do iOS — no Android ela é ignorada em silêncio e o gráfico abriria
        // sempre no dia 1º.
        onContentSizeChange={() => rolagem.current?.scrollToEnd({ animated: false })}
      >
        <Svg width={interna} height={altura}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={traco} stopOpacity="1" />
              <Stop offset="1" stopColor={traco} stopOpacity="0.28" />
            </LinearGradient>
          </Defs>

          <Grade marcas={esc.marcas} y={esc.y} x0={0} x1={interna} colors={colors} />

          {pontos.map((p, i) => {
            const x = i * fatia + (fatia - vao - larguraBarra) / 2 + vao / 2;
            const topoBarra = esc.y(p.valor);
            const h = esc.base - topoBarra;
            const apagada = foco !== null && foco !== i;

            return (
              <G key={i}>
                <Path
                  d={colunaArredondada(x, topoBarra, larguraBarra, h, esc.base)}
                  fill={p.previsto ? 'transparent' : `url(#${id})`}
                  stroke={p.previsto ? traco : undefined}
                  strokeWidth={p.previsto ? 1.5 : 0}
                  strokeDasharray={p.previsto ? '3 3' : undefined}
                  opacity={apagada ? 0.3 : 1}
                />

                {/* Rótulo de dado em toda coluna, pequeno e apagado.
                    
                    A bolha mostrava só o dia tocado, e pra saber quanto foi
                    cada dia era preciso tocar em um por um. O número fica
                    curto ("1,2 mil") pra caber na largura da coluna, e some
                    na coluna em foco, onde a bolha já diz o valor completo. */}
                {foco !== i && p.valor > 0 && (
                  <SvgText
                    x={x + larguraBarra / 2}
                    y={topoBarra - 4}
                    fontSize={FONTE_EIXO - 1}
                    fontFamily={fontFamily.bodyMedium}
                    fill={colors.onSurfaceVariant}
                    textAnchor="middle"
                    opacity={apagada ? 0.5 : 1}
                  >
                    {curto(p.valor)}
                  </SvgText>
                )}

                <SvgText
                  x={x + larguraBarra / 2}
                  y={altura - 7}
                  fontSize={FONTE_EIXO}
                  fontFamily={foco === i ? fontFamily.bodyBold : fontFamily.bodyMedium}
                  fill={foco === i ? colors.onSurface : colors.onSurfaceMuted}
                  textAnchor="middle"
                >
                  {p.rotulo}
                </SvgText>
              </G>
            );
          })}

          {foco !== null && pontos[foco] && (
            <Bolha
              x={foco * fatia + fatia / 2}
              y={esc.y(pontos[foco].valor)}
              texto={formatar(pontos[foco].valor)}
              largura={interna}
              colors={colors}
            />
          )}

          {/* Os alvos de toque vêm POR ÚLTIMO, por cima de tudo.
              
              Eles eram desenhados antes da coluna, e em SVG quem é desenhado
              depois fica por cima — então a coluna recebia o dedo e não fazia
              nada com ele. Só a faixa do eixo, onde não há barra, chegava no
              alvo: era por isso que dava pra tocar no número do dia e não na
              coluna. */}
          {onSelecionar &&
            pontos.map((_, i) => (
              <Rect
                key={`toque${i}`}
                x={i * fatia}
                y={0}
                width={fatia}
                height={altura}
                fill="transparent"
                onPress={() => onSelecionar(i)}
              />
            ))}
        </Svg>
      </ScrollView>
    </View>
  );
}

export interface Grupo {
  rotulo: string;
  /** As barras lado a lado deste grupo — entrou e saiu, na mesma escala. */
  barras: { cor: string; valor: number; previsto?: boolean }[];
}

/**
 * Barras agrupadas: duas séries por rótulo, encostadas.
 *
 * Encostadas de propósito, com folga só ENTRE os grupos: o par entrou/saiu é
 * uma comparação, e comparação se faz com as duas coisas do lado da outra. Com
 * folga igual em tudo o olho perde qual par é par.
 */
export function BarrasAgrupadas({
  grupos,
  largura,
  altura = 210,
  selecionado,
  onSelecionar,
  bolha,
  linha,
}: {
  grupos: Grupo[];
  largura: number;
  altura?: number;
  selecionado?: number | null;
  onSelecionar?: (indice: number) => void;
  /** Texto da bolha do grupo em foco. Sem isso, nenhuma bolha. */
  bolha?: (indice: number) => string;
  /** Série desenhada como linha por cima das barras — o líquido do mês. */
  linha?: { cor: string; valores: number[]; nome?: string };
}) {
  const colors = useCores();
  const semente = useMemo(() => Math.random().toString(36).slice(2, 8), []);

  if (grupos.length === 0 || largura <= 0) return null;

  const esc = escala(
    [...grupos.flatMap((g) => g.barras.map((b) => b.valor)), ...(linha?.valores ?? [])],
    altura,
  );

  const plot = largura - EIXO_LARGURA;
  const fatia = plot / grupos.length;
  const quantasNoGrupo = Math.max(...grupos.map((g) => g.barras.length), 1);
  const vaoEntreGrupos = Math.min(fatia * 0.3, 14);
  const larguraBarra = Math.max(
    4,
    Math.min((fatia - vaoEntreGrupos) / quantasNoGrupo - 2, 22),
  );
  const foco = selecionado ?? null;

  // Todas as cores usadas, pra criar um gradiente por cor (e não por barra).
  const paleta = Array.from(new Set(grupos.flatMap((g) => g.barras.map((b) => b.cor))));

  return (
    <Svg width={largura} height={altura}>
      <Defs>
        {paleta.map((c, i) => (
          <LinearGradient key={i} id={`ba${semente}${i}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c} stopOpacity="1" />
            <Stop offset="1" stopColor={c} stopOpacity="0.3" />
          </LinearGradient>
        ))}
      </Defs>

      <Grade marcas={esc.marcas} y={esc.y} x0={EIXO_LARGURA} x1={largura} colors={colors} />
      <NumerosEixo marcas={esc.marcas} y={esc.y} x={EIXO_LARGURA - 6} colors={colors} />

      {grupos.map((g, i) => {
        const centro = EIXO_LARGURA + i * fatia + fatia / 2;
        const totalLargura = larguraBarra * g.barras.length + 2 * (g.barras.length - 1);
        const inicio = centro - totalLargura / 2;
        const apagado = foco !== null && foco !== i;

        return (
          <G key={i}>
            {g.barras.map((b, j) => {
              const x = inicio + j * (larguraBarra + 2);
              const topoBarra = esc.y(b.valor);
              return (
                <Path
                  key={j}
                  d={colunaArredondada(x, topoBarra, larguraBarra, esc.base - topoBarra, esc.base)}
                  fill={b.previsto ? 'transparent' : `url(#ba${semente}${paleta.indexOf(b.cor)})`}
                  stroke={b.previsto ? b.cor : undefined}
                  strokeWidth={b.previsto ? 1.5 : 0}
                  strokeDasharray={b.previsto ? '3 3' : undefined}
                  opacity={apagado ? 0.3 : 1}
                />
              );
            })}
            <SvgText
              x={centro}
              y={altura - 7}
              fontSize={FONTE_EIXO}
              fontFamily={foco === i ? fontFamily.bodyBold : fontFamily.bodyMedium}
              fill={foco === i ? colors.onSurface : colors.onSurfaceMuted}
              textAnchor="middle"
            >
              {g.rotulo}
            </SvgText>
          </G>
        );
      })}

      {/* Linha do líquido por cima das barras: é a diferença entre as duas
          séries, e diferença se lê melhor como trajeto do que como terceira
          barra pra somar de cabeça. */}
      {linha && linha.valores.length > 0 && (
        <G>
          <Path
            d={caminhoSuave(
              linha.valores.map((v, i) => ({
                x: EIXO_LARGURA + i * fatia + fatia / 2,
                y: esc.y(v),
              })),
            )}
            stroke={linha.cor}
            strokeWidth={2.5}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {linha.valores.map((v, i) => (
            <Circle
              key={i}
              cx={EIXO_LARGURA + i * fatia + fatia / 2}
              cy={esc.y(v)}
              r={foco === i ? 5 : 3.5}
              fill={linha.cor}
              stroke={colors.surface}
              strokeWidth={foco === i ? 2 : 1}
            />
          ))}
        </G>
      )}

      {bolha && foco !== null && grupos[foco] && (
        <Bolha
          x={EIXO_LARGURA + foco * fatia + fatia / 2}
          y={esc.y(Math.max(...grupos[foco].barras.map((b) => b.valor)))}
          texto={bolha(foco)}
          largura={largura}
          colors={colors}
        />
      )}

      {/* Alvos de toque por cima de tudo — mesmo motivo das barras por dia:
          desenhados antes, ficavam embaixo das colunas e da linha do líquido. */}
      {onSelecionar &&
        grupos.map((_, i) => (
          <Rect
            key={`toque${i}`}
            x={EIXO_LARGURA + i * fatia}
            y={0}
            width={fatia}
            height={altura}
            fill="transparent"
            onPress={() => onSelecionar(i)}
          />
        ))}
    </Svg>
  );
}

export interface Serie {
  nome: string;
  cor: string;
  pontos: Ponto[];
}

interface AreaProps {
  /** Uma ou mais séries sobrepostas — entradas e saídas no mesmo eixo. */
  series: Serie[];
  altura?: number;
  largura: number;
  /** Índice em foco: mostra a bolha e a linha-guia vertical. */
  selecionado?: number | null;
  onSelecionar?: (indice: number) => void;
  formatar?: (v: number) => string;
}

/**
 * Áreas em gradiente sobrepostas — o desenho grande das referências.
 *
 * Duas séries no mesmo par de eixos, e não dois gráficos lado a lado: a
 * pergunta do mês a mês é "sobrou ou faltou", e ela se responde pela distância
 * entre as duas linhas. Em gráficos separados essa distância não existe.
 */
export function AreaGradiente({
  series,
  altura = 230,
  largura,
  selecionado,
  onSelecionar,
  formatar = moedaCurta,
}: AreaProps) {
  const colors = useCores();
  const semente = useMemo(() => Math.random().toString(36).slice(2, 8), []);

  const quantos = Math.max(...series.map((s) => s.pontos.length), 0);
  if (quantos === 0 || largura <= 0) return null;

  const esc = escala(
    series.flatMap((s) => s.pontos.map((p) => p.valor)),
    altura,
  );

  const plot = largura - EIXO_LARGURA;
  // Meia fatia de folga nas pontas: ponto colado na borda fica sem bolha e
  // sem rótulo legível.
  const passo = quantos > 1 ? (plot - 24) / (quantos - 1) : 0;
  const x = (i: number) => EIXO_LARGURA + 12 + i * passo;
  const foco = selecionado ?? null;
  const base = series[0]?.pontos ?? [];

  return (
    <Svg width={largura} height={altura}>
      <Defs>
        {series.map((s, si) => (
          <LinearGradient key={si} id={`g${semente}${si}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={s.cor} stopOpacity="0.45" />
            <Stop offset="1" stopColor={s.cor} stopOpacity="0.02" />
          </LinearGradient>
        ))}
      </Defs>

      <Grade marcas={esc.marcas} y={esc.y} x0={EIXO_LARGURA} x1={largura} colors={colors} />
      <NumerosEixo marcas={esc.marcas} y={esc.y} x={EIXO_LARGURA - 6} colors={colors} />

      {/* guia vertical do ponto em foco: amarra a bolha ao rótulo de baixo */}
      {foco !== null && (
        <Line
          x1={x(foco)}
          y1={TOPO}
          x2={x(foco)}
          y2={esc.base}
          stroke={colors.outline}
          strokeWidth={1}
          strokeDasharray="3 4"
        />
      )}

      {series.map((s, si) => {
        const coords = s.pontos.map((p, i) => ({ x: x(i), y: esc.y(p.valor) }));
        if (coords.length === 0) return null;
        const linha = caminhoSuave(coords);
        const area = `${linha} L ${coords[coords.length - 1].x} ${esc.base} L ${coords[0].x} ${esc.base} Z`;

        return (
          <G key={si}>
            <Path d={area} fill={`url(#g${semente}${si})`} />
            <Path
              d={linha}
              stroke={s.cor}
              strokeWidth={2.5}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {coords.map((c, i) => {
              const emFoco = foco === i;
              if (!emFoco && !s.pontos[i].previsto && coords.length > 8) return null;
              return (
                <Circle
                  key={i}
                  cx={c.x}
                  cy={c.y}
                  r={emFoco ? 5 : 3.5}
                  fill={s.pontos[i].previsto ? colors.surface : s.cor}
                  stroke={emFoco ? colors.surface : s.cor}
                  strokeWidth={emFoco ? 2.5 : 1.5}
                />
              );
            })}
          </G>
        );
      })}

      {/* rótulos e alvos de toque: uma coluna invisível por ponto */}
      {base.map((p, i) => (
        <G key={`r${i}`}>
          <Rect
            x={x(i) - passo / 2}
            y={TOPO}
            width={Math.max(passo, 24)}
            height={esc.util + RODAPE}
            fill="transparent"
            onPress={onSelecionar ? () => onSelecionar(i) : undefined}
          />
          <SvgText
            x={x(i)}
            y={altura - 7}
            fontSize={FONTE_EIXO}
            fontFamily={foco === i ? fontFamily.bodyBold : fontFamily.bodyMedium}
            fill={foco === i ? colors.onSurface : colors.onSurfaceMuted}
            textAnchor="middle"
          >
            {p.rotulo}
          </SvgText>
        </G>
      ))}

      {foco !== null &&
        series.map((s, si) =>
          s.pontos[foco] ? (
            <Bolha
              key={si}
              x={x(foco)}
              // Duas bolhas no mesmo x se cobririam: a segunda sobe.
              y={esc.y(s.pontos[foco].valor) - si * 30}
              texto={formatar(s.pontos[foco].valor)}
              largura={largura}
              colors={colors}
            />
          ) : null,
        )}
    </Svg>
  );
}

export interface FatiaRosca {
  rotulo: string;
  valor: number;
  cor: string;
}

/**
 * Rosca de participação, com a fatia escolhida SAINDO das outras.
 *
 * Rosca e não pizza: o buraco no meio dá lugar ao total, que é o número que
 * responde "quanto gastei" antes de "com o quê". E arco é mais fácil de
 * comparar que fatia, porque o olho lê comprimento melhor que ângulo.
 *
 * Tocar numa categoria faz a fatia dela se deslocar pra fora, ao longo da
 * própria bissetriz, engrossar e deixar as outras apagarem. O deslocamento é
 * o que diz "esta" sem precisar de texto — é a mesma leitura de puxar uma
 * carta do baralho.
 */
const DESLOCAMENTO = 10; // px que a fatia escolhida anda pra fora
const ENGROSSA = 6; // px a mais de espessura na escolhida

export function Rosca({
  fatias,
  tamanho = 180,
  espessura = 26,
  centro,
  rodape,
  selecionada = null,
  onSelecionar,
}: {
  fatias: FatiaRosca[];
  tamanho?: number;
  espessura?: number;
  centro?: string;
  rodape?: string;
  selecionada?: number | null;
  onSelecionar?: (indice: number) => void;
}) {
  const colors = useCores();
  const total = fatias.reduce((s, f) => s + f.valor, 0);

  // Folga em volta do desenho, pra fatia que sai não ser cortada pela borda.
  const folga = DESLOCAMENTO + ENGROSSA;
  const lado = tamanho + folga * 2;
  const c = lado / 2;
  const r = (tamanho - espessura) / 2;
  const perimetro = 2 * Math.PI * r;

  // O progresso da animação, de 0 (nada destacado) a 1 (fatia fora).
  //
  // Animated dirigindo um estado, e não o driver nativo: propriedade de SVG
  // (deslocamento, espessura) não passa pelo driver nativo. Uma animação de
  // um quarto de segundo, uma vez por toque, re-renderiza sem custo visível.
  const [progresso, setProgresso] = React.useState(selecionada === null ? 0 : 1);
  const valor = React.useRef(new Animated.Value(selecionada === null ? 0 : 1)).current;
  const anterior = React.useRef<number | null>(selecionada);

  React.useEffect(() => {
    const id = valor.addListener(({ value }) => setProgresso(value));
    return () => valor.removeListener(id);
  }, [valor]);

  React.useEffect(() => {
    // Trocar de uma fatia pra outra recolhe e solta de novo: a nova sai do
    // lugar em vez de "pular" já pra fora.
    const trocou = anterior.current !== null && selecionada !== null && anterior.current !== selecionada;
    anterior.current = selecionada;
    if (trocou) valor.setValue(0);
    Animated.spring(valor, {
      toValue: selecionada === null ? 0 : 1,
      useNativeDriver: false,
      friction: 6,
      tension: 90,
    }).start();
  }, [selecionada, valor]);

  let acumulado = 0;

  /**
   * Qual fatia o dedo tocou — calculado, e não perguntado ao desenho.
   *
   * Cada fatia é um CÍRCULO inteiro com só um trecho do traço pintado, e o
   * Android decide o toque pela área do círculo, não pelo traço visível.
   * Resultado: tocar no meio da rosca (que não é fatia nenhuma) acertava o
   * último círculo desenhado — o Transporte, sempre. Eram os toques fantasmas.
   *
   * Aqui vale a geometria: o dedo tem que estar dentro do ANEL (nem no buraco
   * do meio, nem fora), e o ângulo a partir do topo diz a fatia.
   */
  const tocar = (x: number, y: number) => {
    if (!onSelecionar) return;
    const i = fatiaNoPonto(x, y, c, r, espessura + ENGROSSA, fatias.map((f) => f.valor));
    if (i !== null) onSelecionar(i);
  };

  return (
    <View
      style={{ width: lado, height: lado }}
      onStartShouldSetResponder={() => !!onSelecionar}
      onResponderRelease={(e) => tocar(e.nativeEvent.locationX, e.nativeEvent.locationY)}
    >
      <Svg width={lado} height={lado} pointerEvents="none">
        {/* Trilho cinza só quando NÃO há dado nenhum — aí ele é o desenho do
            vazio. Com dado, ele aparecia no buraco que a fatia escolhida
            deixa ao sair, como uma sombra do lugar de onde ela veio. */}
        {total === 0 && (
          <Circle cx={c} cy={c} r={r} stroke={colors.surfaceHighest} strokeWidth={espessura} fill="none" />
        )}

        {total > 0 &&
          fatias.map((f, i) => {
            const fracao = f.valor / total;
            const comprimento = fracao * perimetro;
            const inicio = acumulado;
            acumulado += fracao;

            const escolhida = selecionada === i;
            // Ângulo do meio da fatia, medido do topo no sentido horário, que
            // é a direção pra onde ela sai.
            const meio = (inicio + fracao / 2) * 2 * Math.PI - Math.PI / 2;
            const anda = escolhida ? DESLOCAMENTO * progresso : 0;
            const apaga = selecionada !== null && !escolhida ? 1 - 0.6 * progresso : 1;

            return (
              <G
                key={i}
                transform={`translate(${Math.cos(meio) * anda} ${Math.sin(meio) * anda})`}
                opacity={apaga}
              >
                <Circle
                  cx={c}
                  cy={c}
                  r={r}
                  stroke={f.cor}
                  strokeWidth={espessura + (escolhida ? ENGROSSA * progresso : 0)}
                  fill="none"
                  strokeDasharray={`${Math.max(comprimento - 2, 0)} ${perimetro}`}
                  strokeDashoffset={-inicio * perimetro}
                  strokeLinecap="butt"
                  // -90° põe o início no topo; sem isso a leitura começa na
                  // direita, que não é como ninguém lê um relógio.
                  transform={`rotate(-90 ${c} ${c})`}
                />
              </G>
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

/** Linha de legenda com bolinha colorida, valor e participação. Tocável. */
export function LinhaLegenda({
  cor,
  rotulo,
  valor,
  percentual,
  onPress,
  selecionada,
}: {
  cor: string;
  rotulo: string;
  valor: string;
  percentual?: number;
  onPress?: () => void;
  selecionada?: boolean;
}) {
  const colors = useCores();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={{ selected: !!selecionada }}
      style={[styles.legenda, selecionada && { backgroundColor: colors.surfaceHigh }]}
    >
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
      {onPress && (
        <Ionicons
          name={selecionada ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={colors.onSurfaceMuted}
        />
      )}
    </Pressable>
  );
}

/** Legenda horizontal de séries, pra dizer qual cor é qual. */
export function LegendaSeries({ series }: { series: { nome: string; cor: string }[] }) {
  const colors = useCores();
  return (
    <View style={styles.legendaSeries}>
      {series.map((s) => (
        <View key={s.nome} style={styles.itemSerie}>
          <View style={[styles.bolinha, { backgroundColor: s.cor }]} />
          <Txt variant="caption" color={colors.onSurfaceVariant}>
            {s.nome}
          </Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  linhaGrafico: { flexDirection: 'row', alignItems: 'flex-start' },
  centroRosca: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legenda: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: 10,
  },
  bolinha: { width: 10, height: 10, borderRadius: 3 },
  legendaNome: { flex: 1 },
  legendaSeries: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.sm },
  itemSerie: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});


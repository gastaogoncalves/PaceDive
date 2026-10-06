// A água das medalhas reagindo à gaveta do Perfil (pedido do dono, 06/10):
// abrir empurra a água pro lado, fechar empurra de novo; só isso, sem dedo e
// sem sensor. Aprovada no protótipo previas/agua-recipiente.html (reação
// mínima, água "grossa").
//
// A física é um tanque raso em colunas (equações de águas rasas, linear):
// cada coluna tem uma altura e entre elas a água corre. A gaveta acelera e
// freia; dentro dela a água sente o contrário (inércia), sobe de um lado,
// volta, passa do ponto e acalma pela viscosidade. Volume constante: o que
// sobe de um lado desce do outro.
//
// Roda UMA vez por movimento da gaveta e vira um roteiro (alturas por
// coluna ao longo do tempo) que a tela toca no motor nativo — a lição da gota:
// nada de desenhar quadro a quadro pelo JavaScript.

/** A curva SAIDA (cubic-bezier(0.22, 1, 0.36, 1)), a mesma da gaveta. */
export function saida(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  // resolve x(s) = t por Newton e devolve y(s)
  const x1 = 0.22, y1 = 1, x2 = 0.36, y2 = 1;
  const bx = (s: number) => 3 * (1 - s) * (1 - s) * s * x1 + 3 * (1 - s) * s * s * x2 + s * s * s;
  const by = (s: number) => 3 * (1 - s) * (1 - s) * s * y1 + 3 * (1 - s) * s * s * y2 + s * s * s;
  const dbx = (s: number) => 3 * (1 - s) * (1 - s) * x1 + 6 * (1 - s) * s * (x2 - x1) + 3 * s * s * (1 - x2);
  let s = t;
  for (let i = 0; i < 8; i++) {
    const d = dbx(s);
    if (Math.abs(d) < 1e-6) break;
    s = Math.max(0, Math.min(1, s - (bx(s) - t) / d));
  }
  return by(s);
}

export interface MovimentoDaGaveta {
  /** 'abrir': entra da direita (anda pra esquerda). 'fechar': sai pra direita. */
  tipo: 'abrir' | 'fechar';
  /** Quanto ela anda, em px (a gaveta anda 104% da própria largura). */
  distancia: number;
  /** Duração do movimento (abrir 460 ms, fechar 320 ms, como a Gaveta). */
  duracaoMs: number;
}

export interface Roteiro {
  /** Instantes (0 a 1) de cada amostra. */
  tempos: number[];
  /** alturas[coluna][amostra], em px (positivo = água mais alta). */
  alturas: number[][];
  duracaoMs: number;
}

export interface OpcoesDaAgua {
  /** Diâmetro do círculo da água, px. */
  diametro: number;
  colunas: number;
  /** Maior altura que a reação pode ter, como fração do diâmetro. */
  amplitude: number;
  /** Quantos ms depois do começo do movimento a medalha começa a tocar (montou tarde). */
  desdeMs?: number;
  /** Quanto tempo depois do movimento a água ainda balança. */
  acalmarMs?: number;
}

const PASSO = 1 / 240; // s
const AMOSTRA = 1 / 30; // s entre amostras do roteiro

/**
 * Simula a água durante o movimento da gaveta e devolve o roteiro.
 * Unidades internas: o diâmetro vale 1.
 */
export function roteiroDaAgua(mov: MovimentoDaGaveta, o: OpcoesDaAgua): Roteiro {
  const N = o.colunas;
  const dx = 1 / N;
  const fundo = 0.5; // profundidade média (fração do diâmetro)
  const g = 16; // com a profundidade, dá um balanço de ~0,7 s
  const viscosidade = 2.6; // 1/s: quanto a corrente perde por segundo ("água grossa")
  const durMov = mov.duracaoMs / 1000;
  const total = durMov + (o.acalmarMs ?? 1800) / 1000;
  const sentido = mov.tipo === 'abrir' ? -1 : 1;
  const dist = mov.distancia / o.diametro; // em diâmetros

  // posição da medalha ao longo do tempo (diâmetros)
  const pos = (t: number) => sentido * dist * saida(t / durMov);

  const h = new Float64Array(N); // altura de cada coluna
  const u = new Float64Array(N + 1); // corrente entre colunas (paredes: u[0] = u[N] = 0)
  const amostras: number[][] = Array.from({ length: N }, () => []);
  const tempos: number[] = [];
  let maior = 1e-9;
  let proxima = 0;
  const desde = (o.desdeMs ?? 0) / 1000;

  // começa parada: a gaveta sai do repouso de uma vez (o tranco inicial conta)
  let vAnt = 0;
  for (let t = 0; t <= total + 1e-9; t += PASSO) {
    const v = (pos(t + PASSO) - pos(t)) / PASSO;
    const a = (v - vAnt) / PASSO; // aceleração da medalha
    vAnt = v;
    // corrente: puxada pela diferença de altura, empurrada pela inércia (−a), freada pela viscosidade
    for (let i = 1; i < N; i++) {
      u[i] += (-g * (h[i] - h[i - 1]) / dx - a - viscosidade * u[i]) * PASSO;
    }
    // altura: a água que entra menos a que sai
    for (let i = 0; i < N; i++) h[i] += (-fundo * (u[i + 1] - u[i]) / dx) * PASSO;
    for (let i = 0; i < N; i++) maior = Math.max(maior, Math.abs(h[i]));
    if (t >= desde - 1e-9 && t >= proxima - 1e-9) {
      tempos.push(t);
      for (let i = 0; i < N; i++) amostras[i].push(h[i]);
      proxima = t + AMOSTRA;
    }
  }
  // escala: a maior altura do movimento inteiro vira `amplitude` do diâmetro
  const escala = (o.amplitude * o.diametro) / maior;
  const t0 = tempos[0] ?? 0;
  const t1 = tempos[tempos.length - 1] ?? 1;
  return {
    tempos: tempos.map((t) => (t1 > t0 ? (t - t0) / (t1 - t0) : 0)),
    alturas: amostras.map((col) => col.map((x) => x * escala)),
    duracaoMs: Math.max(1, (t1 - t0) * 1000),
  };
}

// A física da "gota" que sai da linha da barra de abas quando um lançamento
// entra no Financeiro (validada pelo dono numa prévia antes de vir pro app).
//
// A própria linha da barra levanta e afina até virar um fio; uma gotinha se
// forma na ponta, se solta e sobe numa mola até o lugar do selo "+1". A linha
// volta SEM mergulhar na barra (o que passaria pra dentro é achatado a 1/5) e
// fica uma turbulência de ~2 px que se espalha pros lados e morre.
//
// Função pura: quem chama passa o tempo de cada quadro; o desenho fica no
// componente (components/GotaNaBarra.tsx). Tudo em px, com "pra cima" positivo.

export interface QuadroDaGota {
  /** Altura do sino da linha (negativo = afunda). */
  altura: number;
  /** Largura do sino: 16 px no começo, ~4,5 px quando vira fio. */
  largura: number;
  /** Altura do centro da gota acima da linha. */
  gotaY: number;
  /** Raio da gota (0 = não desenha). */
  raio: number;
  /** 0 = cor da linha, 1 = verde. */
  cor: number;
  /** Amplitude da turbulência e a fase dela (a onda anda pros lados). */
  onda: number;
  fase: number;
  /** Momento de o selo "+1" entrar (vira true uma vez e fica). */
  selo: boolean;
  /** Acabou: a linha assentou e a gota sumiu sob o selo. */
  fim: boolean;
}

export const ALTURA_DO_SELO = 26;
const PREPARO_MS = 110;
const SOLTA_MS = 520;
const ALTURA_DO_FIO = 15;

interface Mola {
  x: number;
  v: number;
}

const limitar = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function passo(m: Mola, alvo: number, rigidez: number, amortecimento: number, dt: number) {
  const a = -rigidez * (m.x - alvo) - amortecimento * m.v;
  m.v += a * dt;
  m.x += m.v * dt;
}

/** Cria a simulação. `avancar(ms)` anda o tempo e devolve o quadro. */
export function criarGota() {
  let t = 0;
  let solta = false;
  let tSolta = 0;
  let raioSolta = 0;
  let selo = false;
  const fio: Mola = { x: 0, v: 0 };
  const gota: Mola = { x: 0, v: 0 };

  return function avancar(ms: number): QuadroDaGota {
    // Nunca anda pra trás, e um engasgo longo não vira um salto.
    const dtMs = Math.min(32, Math.max(0, ms));
    const dt = dtMs / 1000;
    t += dtMs;

    let altura = 0;
    let largura = 16;
    let gotaY = 0;
    let raio = 0;
    let cor = 0;
    let onda = 0;
    let fase = 0;

    if (t < PREPARO_MS) {
      // Preparação: a linha encosta 1 px pra baixo, quase só sentida.
      altura = -Math.sin(Math.PI * (t / PREPARO_MS));
    } else if (!solta) {
      // A linha sobe e afina; a gotinha nasce na ponta.
      const p = limitar((t - PREPARO_MS) / (SOLTA_MS - PREPARO_MS));
      const e = suave(p);
      altura = ALTURA_DO_FIO * e;
      largura = 16 - 11.5 * e;
      raio = 3.2 * limitar((p - 0.35) / 0.65);
      gotaY = altura + raio * 0.35;
      cor = e * 0.6;
      if (p >= 1) {
        solta = true;
        tSolta = t;
        raioSolta = raio;
        fio.x = altura;
        fio.v = 0;
        gota.x = gotaY;
        gota.v = 260; // sai com impulso pra cima
      }
    }

    if (solta) {
      passo(fio, 0, 700, 34, dt); // volta bem amortecida
      passo(gota, ALTURA_DO_SELO, 170, 11, dt); // passa do ponto e volta
      const ds = (t - tSolta) / 1000;
      altura = fio.x > 0 ? fio.x : fio.x * 0.2;
      largura = 4.5 + 9 * limitar(ds / 0.25);
      gotaY = gota.x;
      raio = raioSolta + (8 - raioSolta) * limitar(ds / 0.22);
      cor = 0.6 + 0.4 * limitar(ds / 0.2);
      onda = 2 * Math.exp(-ds / 0.28);
      fase = ds * 38;
      if (ds > 0.26) selo = true;
      // A gota se apaga por baixo do selo que entra.
      if (selo) raio *= 1 - limitar((ds - 0.26) / 0.18);
    }

    const fim = solta && selo && raio <= 0 && Math.abs(fio.x) < 0.03 && Math.abs(fio.v) < 0.5 && onda < 0.02;
    return { altura, largura, gotaY, raio, cor, onda, fase, selo, fim };
  };
}

/** Altura da linha no ponto `dx` (distância ao centro da aba), num quadro. */
export function alturaDaLinha(q: QuadroDaGota, dx: number): number {
  const d = dx / q.largura;
  const ad = Math.abs(dx);
  const turbulencia = q.onda * Math.sin(ad / 5 - q.fase) * Math.exp(-(ad / 40) * (ad / 40));
  return q.altura * Math.exp(-d * d) + turbulencia;
}

export interface RoteiroDaGota {
  /** Duração total, em ms. */
  duracao: number;
  /** Tempo de cada amostra, de 0 a 1 (pra `interpolate`). */
  tempos: number[];
  quadros: QuadroDaGota[];
  /** Quando o selo "+1" entra, em ms. */
  seloEm: number;
}

/**
 * A animação inteira calculada de antemão, em amostras.
 *
 * No celular, desenhar quadro a quadro pelo JavaScript não apareceu. Com o
 * roteiro pronto, o componente entrega tudo ao motor nativo de animação
 * (`useNativeDriver`), o mesmo que já anima o selo — e ele só segue as
 * amostras, sem depender do JavaScript durante a animação.
 */
export function roteiroDaGota(passoSimulacaoMs = 8, passoAmostraMs = 24): RoteiroDaGota {
  const avancar = criarGota();
  const quadros: QuadroDaGota[] = [];
  const ms: number[] = [];
  let seloEm = -1;
  let proxima = 0;
  let t = 0;
  // O primeiro quadro é o repouso (linha reta, sem gota).
  quadros.push({ altura: 0, largura: 16, gotaY: 0, raio: 0, cor: 0, onda: 0, fase: 0, selo: false, fim: false });
  ms.push(0);
  for (; t < 5000; ) {
    t += passoSimulacaoMs;
    const q = avancar(passoSimulacaoMs);
    if (q.selo && seloEm < 0) seloEm = t;
    if (t >= proxima + passoAmostraMs || q.fim) {
      proxima = t;
      quadros.push(q);
      ms.push(t);
    }
    if (q.fim) break;
  }
  // E termina no repouso de novo, sem resto nenhum.
  quadros.push({ altura: 0, largura: 16, gotaY: 0, raio: 0, cor: 1, onda: 0, fase: 0, selo: true, fim: true });
  ms.push(t + passoAmostraMs);
  const duracao = ms[ms.length - 1];
  return { duracao, tempos: ms.map((x) => x / duracao), quadros, seloEm };
}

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
/** Onde o selo acaba, por baixo (ele tem 22 px de altura, centrado a 26). */
export const BASE_DO_SELO = ALTURA_DO_SELO - 11;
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
  /** Duração total, em ms (ida, selo na tela e volta). */
  duracao: number;
  /** Tempo de cada amostra, de 0 a 1 (pra `interpolate`). */
  tempos: number[];
  quadros: QuadroDaGota[];
  /** Quando o selo começa a entrar e quando começa a sair, em ms. */
  seloEm: number;
  seloSai: number;
}

/** Quanto tempo o selo fica na tela (pedido do dono: ~2 s e some). */
export const SELO_NA_TELA_MS = 2000;
/** A entrada e a saída do selo (tempos fixos: a mola do Android não "terminava"
 *  e o selo ficava preso na tela). */
export const SELO_ENTRA_MS = 280;
export const SELO_SAI_MS = 220;

const REPOUSO: QuadroDaGota = { altura: 0, largura: 16, gotaY: 0, raio: 0, cor: 0, onda: 0, fase: 0, selo: false, fim: false };

/**
 * A animação inteira calculada de antemão, em amostras: ida, selo parado e
 * VOLTA (a mesma animação ao contrário — o selo vira gota, desce, entra na
 * linha e ela balança).
 *
 * No celular, desenhar quadro a quadro pelo JavaScript não apareceu. Com o
 * roteiro pronto, o componente entrega tudo ao motor nativo de animação
 * (`useNativeDriver`), o mesmo que anima o selo — ele só segue as amostras.
 */
export function roteiroDaGota(passoSimulacaoMs = 8, passoAmostraMs = 24): RoteiroDaGota {
  // Ida: a simulação, amostrada.
  const avancar = criarGota();
  const ida: { ms: number; q: QuadroDaGota }[] = [{ ms: 0, q: REPOUSO }];
  let seloEm = -1;
  let proxima = 0;
  let t = 0;
  while (t < 5000) {
    t += passoSimulacaoMs;
    const q = avancar(passoSimulacaoMs);
    if (q.selo && seloEm < 0) seloEm = t;
    if (t >= proxima + passoAmostraMs || q.fim) {
      proxima = t;
      ida.push({ ms: t, q });
    }
    if (q.fim) break;
  }
  const fimDaIda = t;

  // Selo na tela ~2 s: entra em `seloEm`, começa a sair em `seloSai`.
  const seloSai = seloEm + SELO_NA_TELA_MS - SELO_SAI_MS;

  // Volta: o trecho da ida do fio subindo até a gota sumir sob o selo, de
  // trás pra frente — sem a turbulência (ela é da soltura, não da chegada).
  //
  // Sem bolinha em cima do número: na ida a gota vira o selo, mas na volta
  // ela aparecia inteira no lugar dele enquanto o selo sumia (o dono viu uma
  // bolinha por cima do "+1" antes de descer). Agora a gota só existe abaixo
  // do selo: o selo encolhe e some, e é a linha que sobe até ele e recolhe.
  const corte = seloEm + 180;
  const trecho = ida.filter((x) => x.ms <= corte);
  const quadros: QuadroDaGota[] = [];
  const ms: number[] = [];
  for (const x of ida) {
    quadros.push(x.q);
    ms.push(x.ms);
  }
  // Parado (linha reta, gota escondida) até a volta.
  const inicioVolta = Math.max(seloSai, fimDaIda + passoAmostraMs);
  quadros.push({ ...REPOUSO, cor: 1, selo: true });
  ms.push(inicioVolta);
  for (let i = trecho.length - 1; i >= 0; i--) {
    const q = trecho[i].q;
    const abaixoDoSelo = limitar((BASE_DO_SELO + 2 - q.gotaY) / 4);
    quadros.push({ ...q, raio: q.raio * abaixoDoSelo, onda: 0, fase: 0 });
    ms.push(inicioVolta + (corte - trecho[i].ms));
  }
  // A chegada: a linha balança (a mesma turbulência da ida) e assenta.
  const chegada = ms[ms.length - 1];
  for (let d = passoAmostraMs; d <= 560; d += passoAmostraMs) {
    const ds = d / 1000;
    quadros.push({ ...REPOUSO, onda: 2 * Math.exp(-ds / 0.28), fase: ds * 38 });
    ms.push(chegada + d);
  }
  quadros.push({ ...REPOUSO, cor: 1, selo: true, fim: true });
  ms.push(chegada + 560 + passoAmostraMs);

  const duracao = ms[ms.length - 1];
  return { duracao, tempos: ms.map((x) => x / duracao), quadros, seloEm, seloSai };
}

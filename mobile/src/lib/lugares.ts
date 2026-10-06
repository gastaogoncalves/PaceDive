// Lugares (Casa, Trabalho, Faculdade…) e o que o Contador faz com eles:
// saber que você CHEGOU (pra fechar a medição sozinho) e juntar as rotas em
// pares de ida e volta. Funções puras — quem chama passa a posição e a hora.

import { duracaoEmMs, pontasDoRotulo, type Meio, type Registro } from './contador';

export interface Lugar {
  id: number;
  nome: string;
  lat: number;
  lng: number;
  /** Raio de chegada, em metros. */
  raio: number;
  /** O endereço escolhido na busca (nulo quando salvo pelo GPS). */
  endereco?: string | null;
  /** O setor ("Casa", "Trabalho", "Academia"…): junta Minha casa e Casa da namorada. */
  setor?: string | null;
}

export interface Posicao {
  lat: number;
  lng: number;
  /** Precisão do GPS em metros (quanto menor, melhor). */
  precisao?: number | null;
  /** Quando foi lida (ms). */
  em: number;
}

/** Raio padrão: ~ um quarteirão. Menos que isso e o GPS erra a chegada. */
export const RAIO_PADRAO = 150;

/** Distância entre dois pontos em metros (fórmula de haversine). */
export function distanciaMetros(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6_371_000;
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Chegou no lugar? Dentro do raio — mas leitura muito imprecisa (GPS dentro
 * de prédio, 500 m de erro) não conta: fechar a medição errada é pior que
 * esperar a próxima leitura.
 */
export function chegou(pos: Posicao, lugar: Lugar): boolean {
  if (pos.precisao != null && pos.precisao > Math.max(200, lugar.raio * 2)) return false;
  // Dentro de prédio o GPS erra 30–80 m: conta parte da margem de erro da
  // leitura (até 50 m). Com 100 m ela fazia parar antes da hora (dono, 04/10);
  // e quem confirma a chegada é a SEGUNDA leitura seguida dentro (registrar).
  const folga = Math.min(pos.precisao ?? 0, 50);
  return distanciaMetros(pos, lugar) <= lugar.raio + folga;
}

/**
 * Chegou SEM dúvida: o círculo de erro inteiro da leitura cabe no raio. Aí
 * uma leitura basta — a segunda pode nunca vir (parado no destino o celular
 * quase não manda posição nova; dono, 06/10: "não parou quando cheguei").
 */
export function chegouComCerteza(pos: Posicao, lugar: Lugar): boolean {
  if (pos.precisao == null || pos.precisao > 50) return false;
  return distanciaMetros(pos, lugar) + pos.precisao <= lugar.raio;
}

const chave = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** O lugar salvo com esse nome (sem diferenciar maiúscula/espaço). */
export function lugarPorNome(lugares: Lugar[], nome: string): Lugar | undefined {
  return lugares.find((l) => chave(l.nome) === chave(nome));
}

// ------------------------------------------------------------ setores
//
// Pedido do dono: os lugares se agrupam por SETOR. "Saindo de casa — de qual
// casa?": em Casa ficam Minha casa e Casa da namorada; em Trabalho, Fábrica e
// Escritório; em Academia, as três academias.

export const SETORES = ['Casa', 'Trabalho', 'Faculdade', 'Academia', 'Estação'];
export const SEM_SETOR = 'Outros';

/** Palavras no nome → setor (só quando o lugar não tem setor escolhido). */
const TIPOS: [string[], string][] = [
  [['fatec', 'etec', 'faculdade', 'universidade', 'unifesp', 'umc', 'usp', 'unesp', 'unicamp', 'fmu', 'uninove', 'senai', 'senac', 'escola', 'colegio', 'campus', 'instituto federal'], 'Faculdade'],
  [['academia', 'smart fit', 'smartfit', 'bluefit', 'bodytech', 'selfit', 'crossfit'], 'Academia'],
  [['estacao', 'terminal', 'metro', 'cptm', 'rodoviaria', 'aeroporto'], 'Estação'],
  [['shopping', 'mall', 'mercado', 'supermercado', 'atacadao', 'assai', 'carrefour'], 'Compras'],
  [['hospital', 'clinica', 'ubs', 'upa', 'laboratorio', 'consultorio'], 'Saúde'],
];

/** Sem acento e sem maiúscula, pra "estacao" achar "Estação". */
export const simples = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

/**
 * O setor do lugar. Lugar antigo (sem setor salvo) é deduzido do nome:
 * "Casa da namorada" → Casa; "Academia Poá" → Academia.
 */
export function setorDe(l: Pick<Lugar, 'nome' | 'setor'>): string {
  const salvo = l.setor?.trim();
  if (salvo) return salvo;
  const nome = simples(l.nome);
  const achado = SETORES.find((s) => nome === simples(s) || nome.startsWith(`${simples(s)} `) || nome.endsWith(` ${simples(s)}`));
  if (achado) return achado;
  // Nome que veio da busca de endereço ("Fatec Mogi das Cruzes", "Mogi
  // Shopping"): deduz pelo tipo de lugar — antes tudo isso caía em "Outros"
  // e as rotas viravam "OUTROS ⇄ OUTROS" (dono, 04/10).
  const palavras = ` ${nome.replace(/[^a-z0-9]+/g, ' ')} `;
  const porTipo = TIPOS.find(([termos]) => termos.some((t) => palavras.includes(` ${t} `)));
  return porTipo?.[1] ?? SEM_SETOR;
}

export interface GrupoDeLugares {
  setor: string;
  lugares: Lugar[];
}

/** Os lugares por setor: os de sempre primeiro (Casa, Trabalho…), os seus depois, Outros no fim. */
export function agruparPorSetor(lugares: Lugar[]): GrupoDeLugares[] {
  const grupos = new Map<string, Lugar[]>();
  for (const l of lugares) {
    const s = setorDe(l);
    const k = [...grupos.keys()].find((x) => simples(x) === simples(s)) ?? s;
    grupos.set(k, [...(grupos.get(k) ?? []), l]);
  }
  const peso = (s: string) => {
    if (simples(s) === simples(SEM_SETOR)) return 1000;
    const i = SETORES.findIndex((x) => simples(x) === simples(s));
    return i >= 0 ? i : 100;
  };
  return [...grupos]
    .map(([setor, ls]) => ({ setor, lugares: [...ls].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')) }))
    .sort((a, b) => peso(a.setor) - peso(b.setor) || a.setor.localeCompare(b.setor, 'pt-BR'));
}

/**
 * O que aparece ao digitar: se o texto bate com o SETOR ("casa"), vêm todos
 * os lugares dele; se bate só com o nome ("poá"), só esses.
 */
export function filtrarLugares(lugares: Lugar[], texto: string): GrupoDeLugares[] {
  const q = simples(texto);
  const grupos = agruparPorSetor(lugares);
  if (!q) return grupos;
  return grupos
    .map((g) =>
      simples(g.setor).includes(q) ? g : { setor: g.setor, lugares: g.lugares.filter((l) => simples(l.nome).includes(q)) },
    )
    .filter((g) => g.lugares.length > 0);
}

/** O setor de um nome de lugar (pelo cadastro); nome desconhecido fica como é. */
export function setorDoNome(lugares: Lugar[], nome: string): string {
  const l = lugarPorNome(lugares, nome);
  return l ? setorDe(l) : nome;
}

// ------------------------------------------------------------ vigia de chegada

/** O que o vigia (GPS) acompanha durante uma medição. */
export interface Vigia {
  /** Sem destino salvo, o GPS só grava o caminho e marca os pontos. */
  destino: Lugar | null;
  /** Pontos do meio do caminho (ex.: Estação) — marcados sozinhos ao passar. */
  pontos: Lugar[];
  /** Quando a vigia começou (ms): a cerca do Android avisa "já está dentro" ao ligar. */
  desde?: number;
}

export type EventoDeLugar = { tipo: 'ponto'; nome: string; em: number } | { tipo: 'chegada'; nome: string; em: number };

/**
 * Uma leitura de GPS → o que aconteceu. `jaVistos` evita marcar o mesmo ponto
 * duas vezes. Chegada no destino encerra (quem chama para de vigiar).
 */
export function lerPosicao(v: Vigia, pos: Posicao, jaVistos: string[]): EventoDeLugar[] {
  const eventos: EventoDeLugar[] = [];
  for (const p of v.pontos) {
    if (jaVistos.includes(chave(p.nome))) continue;
    if (chegou(pos, p)) eventos.push({ tipo: 'ponto', nome: p.nome, em: pos.em });
  }
  if (v.destino && chegou(pos, v.destino)) eventos.push({ tipo: 'chegada', nome: v.destino.nome, em: pos.em });
  return eventos;
}

// ------------------------------------------------------------ rotas de ida e volta

export interface Sentido {
  /** "Casa → Faculdade" */
  nome: string;
  vezes: number;
  media: number;
  melhor: number;
  ultima: number;
  /** O meio mais usado nesse sentido. */
  meio: Meio | null;
}

export interface MacroRota {
  /** Chave estável do par (pra navegação). */
  id: string;
  a: string;
  b: string;
  ida: Sentido | null;
  volta: Sentido | null;
  /** Medições dos dois sentidos, a mais recente primeiro. */
  historico: Registro[];
  quando: string;
}

function resumirSentido(nome: string, lista: Registro[]): Sentido | null {
  if (!lista.length) return null;
  const ordenada = [...lista].sort((x, y) => y.startedAt.localeCompare(x.startedAt));
  const tempos = ordenada.map(duracaoEmMs);
  const contagem = new Map<Meio, number>();
  for (const r of ordenada) if (r.mode) contagem.set(r.mode, (contagem.get(r.mode) ?? 0) + 1);
  const meio = [...contagem].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
  return {
    nome,
    vezes: tempos.length,
    media: Math.round(tempos.reduce((s, t) => s + t, 0) / tempos.length),
    melhor: Math.min(...tempos),
    ultima: tempos[0],
    meio,
  };
}

/**
 * Junta as medições em rotas de IDA e VOLTA ("Casa ⇄ Faculdade"). O par sai
 * das pontas do nome ("Casa → Faculdade"). Ida é o sentido que sai de Casa
 * (se um dos lados se chama casa); senão, o sentido mais medido.
 * Medição sem pontas no nome ("Corrida") não entra aqui.
 */
export function macroRotas(registros: Registro[]): MacroRota[] {
  const pares = new Map<string, { nomes: Map<string, string>; regs: Registro[] }>();
  for (const r of registros) {
    const { origem, destino } = pontasDoRotulo(r.label);
    if (origem === 'Início' && destino === 'Chegada') continue;
    const [k1, k2] = [chave(origem), chave(destino)].sort();
    const id = `${k1}|${k2}`;
    const g = pares.get(id) ?? { nomes: new Map<string, string>(), regs: [] as Registro[] };
    if (!g.nomes.has(chave(origem))) g.nomes.set(chave(origem), origem);
    if (!g.nomes.has(chave(destino))) g.nomes.set(chave(destino), destino);
    g.regs.push(r);
    pares.set(id, g);
  }

  const rotas: MacroRota[] = [];
  for (const [id, g] of pares) {
    const [k1, k2] = id.split('|');
    const de = (r: Registro) => chave(pontasDoRotulo(r.label).origem);
    const sai1 = g.regs.filter((r) => de(r) === k1);
    const sai2 = g.regs.filter((r) => de(r) === k2);
    // Ida sai de casa; sem casa no par, o sentido mais medido.
    const primeiro = k2 === 'casa' || (k1 !== 'casa' && sai2.length > sai1.length) ? k2 : k1;
    const segundo = primeiro === k1 ? k2 : k1;
    const a = g.nomes.get(primeiro)!;
    const b = g.nomes.get(segundo)!;
    const historico = [...g.regs].sort((x, y) => y.startedAt.localeCompare(x.startedAt));
    rotas.push({
      id,
      a,
      b,
      ida: resumirSentido(`${a} → ${b}`, g.regs.filter((r) => de(r) === primeiro)),
      volta: resumirSentido(`${b} → ${a}`, g.regs.filter((r) => de(r) === segundo)),
      historico,
      quando: historico[0].startedAt,
    });
  }
  return rotas.sort((x, y) => y.quando.localeCompare(x.quando));
}

/** Essa medição é de ida na rota? */
export function ehIda(rota: Pick<MacroRota, 'a'>, r: Registro): boolean {
  return chave(pontasDoRotulo(r.label).origem) === chave(rota.a);
}

// ------------------------------------------------------------ destinos

export interface Origem {
  /** "Casa" */
  nome: string;
  /** A rota (ida e volta) desse par — pra abrir a tela dela. */
  rotaId: string;
  vezes: number;
  media: number;
  melhor: number;
  /** O meio mais usado vindo daqui. */
  meio: Meio | null;
}

export interface Destino {
  nome: string;
  /** De onde já se mediu até aqui, a mais usada primeiro. */
  origens: Origem[];
  quando: string;
}

/**
 * As medições por DESTINO (pedido do dono, 04/10): "Fatec Mogi" com quanto
 * leva de cada lugar de onde já se saiu pra ir até lá. Sai das pontas do
 * nome, como as rotas; medição sem pontas ("Corrida") não entra.
 */
export function destinos(registros: Registro[]): Destino[] {
  const grupos = new Map<string, { nome: string; regs: Registro[] }>();
  for (const r of registros) {
    const { origem, destino } = pontasDoRotulo(r.label);
    if (origem === 'Início' && destino === 'Chegada') continue;
    const g = grupos.get(chave(destino)) ?? { nome: destino, regs: [] as Registro[] };
    g.regs.push(r);
    grupos.set(chave(destino), g);
  }

  const lista: Destino[] = [];
  for (const [kd, g] of grupos) {
    const porOrigem = new Map<string, { nome: string; regs: Registro[] }>();
    for (const r of g.regs) {
      const o = pontasDoRotulo(r.label).origem;
      const po = porOrigem.get(chave(o)) ?? { nome: o, regs: [] as Registro[] };
      po.regs.push(r);
      porOrigem.set(chave(o), po);
    }
    const origens: Origem[] = [...porOrigem].map(([ko, po]) => {
      const s = resumirSentido(po.nome, po.regs)!;
      return { nome: po.nome, rotaId: [ko, kd].sort().join('|'), vezes: s.vezes, media: s.media, melhor: s.melhor, meio: s.meio };
    });
    origens.sort((a, b) => b.vezes - a.vezes || a.media - b.media);
    const quando = g.regs.reduce((m, r) => (r.startedAt > m ? r.startedAt : m), '');
    lista.push({ nome: g.nome, origens, quando });
  }
  return lista.sort((a, b) => b.quando.localeCompare(a.quando));
}

// ------------------------------------------------------------ busca de endereço

// Abreviações que o mapa escreve por extenso: não servem pra conferir.
const ABREVIADAS = new Set(['dr', 'dra', 'av', 'r', 'prof', 'profa', 'jd', 'vl', 'sta', 'sto', 'pq', 'est', 'rod', 'al', 'pca', 'eng', 'cel', 'sr', 'sra']);

/**
 * O endereço combina com o que está digitado agora? Cada palavra digitada
 * (menos as curtas e as abreviações) tem que começar alguma palavra do nome
 * ou do detalhe. É o que impede a resposta de "etec" ("Fatec…") de ficar na
 * tela quando já está escrito "etec ferraz de vasconcelos" (dono, 02/10).
 */
export function enderecoCombina(e: { nome: string; detalhe: string }, digitado: string): boolean {
  const palavras = simples(`${e.nome} ${e.detalhe}`).split(/[^a-z0-9]+/).filter(Boolean).map(som);
  const buscadas = simples(digitado)
    .split(/[^a-z0-9]+/)
    // Número da casa não conta: o mapa quase nunca tem (vem "aproximado").
    .filter((p) => p.length >= 3 && !ABREVIADAS.has(p) && !/^\d+$/.test(p))
    .map(som);
  const faltam = buscadas.filter((p) => !palavras.some((w) => w.startsWith(p))).length;
  // Endereço longo ("rua tal, bairro, cidade"): o bairro do mapa pode ter
  // outro nome; uma palavra pode faltar.
  return faltam === 0 || (buscadas.length >= 3 && faltam === 1);
}

/** Grafias que soam igual: "moji" = "mogi", "braz" = "bras" (dono, 04/10). */
const som = (w: string) =>
  w.replace(/j(?=[ei])/g, 'g').replace(/z$/, 's').replace(/y/g, 'i').replace(/ph/g, 'f').replace(/ss/g, 's');

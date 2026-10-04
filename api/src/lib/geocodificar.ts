// Busca de endereço pro Contador ("fatec mogi das cruzes" → onde fica).
//
// Sem Google (pediria chave e cartão): usa o OpenStreetMap. Primeiro o
// Photon (komoot), feito pra buscar enquanto se digita; se ele não achar
// nada ou cair, uma consulta ao Nominatim (o buscador oficial do OSM, que
// pede identificação e pouco uso — o app digita com pausa e só pede a partir
// de 3 letras). Os dois só são chamados daqui do servidor: o app não fala
// com terceiros e a política de segurança do site continua fechada.

export interface Endereco {
  /** "Fatec Mogi das Cruzes" */
  nome: string;
  /** "Rua Carlos Barattino, 908 · Vila Nova Mogilar · Mogi das Cruzes · SP" */
  detalhe: string;
  lat: number;
  lng: number;
  /**
   * O mapa não tem o número da casa: o ponto é o da RUA, com o número que
   * a pessoa digitou no nome (o app pede pra tocar no ponto exato).
   */
  aproximado?: boolean;
}

/** Por dentro: o que dá pra saber do resultado pra ordenar. */
type Achado = Endereco & { numeroDaCasa?: string; ehRua?: boolean };

const UF: Record<string, string> = {
  Acre: 'AC', Alagoas: 'AL', Amapá: 'AP', Amazonas: 'AM', Bahia: 'BA', Ceará: 'CE', 'Distrito Federal': 'DF',
  'Espírito Santo': 'ES', Goiás: 'GO', Maranhão: 'MA', 'Mato Grosso': 'MT', 'Mato Grosso do Sul': 'MS',
  'Minas Gerais': 'MG', Pará: 'PA', Paraíba: 'PB', Paraná: 'PR', Pernambuco: 'PE', Piauí: 'PI',
  'Rio de Janeiro': 'RJ', 'Rio Grande do Norte': 'RN', 'Rio Grande do Sul': 'RS', Rondônia: 'RO', Roraima: 'RR',
  'Santa Catarina': 'SC', 'São Paulo': 'SP', Sergipe: 'SE', Tocantins: 'TO',
};
const sigla = (estado: unknown) => (typeof estado === 'string' ? (UF[estado] ?? estado) : '');
const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const rua = (r: unknown, n: unknown) => [texto(r), texto(n)].filter(Boolean).join(', ');

function montar(nome: string, partes: string[], lat: number, lng: number, extra: Partial<Achado> = {}): Achado | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  const unicas = partes.filter((p, i) => p && p !== nome && partes.indexOf(p) === i);
  const n = nome || unicas.shift() || '';
  if (!n) return null;
  return { nome: n.slice(0, 120), detalhe: unicas.join(' · ').slice(0, 200), lat, lng, ...extra };
}

function semRepetidos<T extends Endereco>(lista: (T | null)[]): T[] {
  const vistos = new Set<string>();
  const out: T[] = [];
  for (const e of lista) {
    if (!e) continue;
    const k = `${e.nome}|${e.detalhe}`.toLowerCase();
    if (vistos.has(k)) continue;
    vistos.add(k);
    out.push(e);
  }
  return out;
}

/** Resposta do Photon (GeoJSON) → endereços. */
export function lerPhoton(json: unknown): Achado[] {
  const features = (json as { features?: unknown[] })?.features;
  if (!Array.isArray(features)) return [];
  return semRepetidos(
    features.map((f) => {
      const g = (f as { geometry?: { coordinates?: unknown[] } }).geometry?.coordinates;
      const p = ((f as { properties?: Record<string, unknown> }).properties ?? {}) as Record<string, unknown>;
      if (!Array.isArray(g) || g.length < 2) return null;
      const nome = texto(p.name);
      return montar(
        nome,
        [rua(p.street, p.housenumber), texto(p.district), texto(p.city) || texto(p.county), sigla(p.state)],
        Number(g[1]),
        Number(g[0]),
        { numeroDaCasa: texto(p.housenumber) || undefined, ehRua: p.osm_key === 'highway' },
      );
    }),
  );
}

/** Resposta do Nominatim (jsonv2 com addressdetails) → endereços. */
export function lerNominatim(json: unknown): Achado[] {
  if (!Array.isArray(json)) return [];
  return semRepetidos(
    json.map((r) => {
      const x = r as Record<string, unknown>;
      const a = (x.address ?? {}) as Record<string, unknown>;
      const cidade = texto(a.city) || texto(a.town) || texto(a.village) || texto(a.municipality);
      const nome = texto(x.name) || texto(x.display_name).split(',')[0]?.trim() || '';
      return montar(
        nome,
        [rua(a.road, a.house_number), texto(a.suburb) || texto(a.neighbourhood), cidade, sigla(a.state)],
        Number(x.lat),
        Number(x.lon),
        { numeroDaCasa: texto(a.house_number) || undefined, ehRua: x.category === 'highway' },
      );
    }),
  );
}

/** O endereço como fica guardado no lugar. */
export function enderecoComoTexto(e: Pick<Endereco, 'nome' | 'detalhe'>): string {
  return [e.nome, e.detalhe].filter(Boolean).join(' · ').slice(0, 200);
}

const IDENTIDADE = 'PaceDive/1.0 (app pessoal; github.com/gastaogoncalves)';
// O Brasil inteiro, pra "fatec" não achar uma rua na Alemanha.
const BRASIL = '-74.0,-34.0,-34.0,5.5';

async function pedir(url: string, limite = 5000): Promise<unknown> {
  const r = await fetch(url, { headers: { 'User-Agent': IDENTIDADE, 'Accept-Language': 'pt-BR' }, signal: AbortSignal.timeout(limite) });
  if (!r.ok) throw new Error(`busca respondeu ${r.status}`);
  return r.json();
}

// Abreviações de endereço que se digita e o mapa aberto (OpenStreetMap) não
// entende: lá as ruas têm o nome por extenso ("Rua Doutor José…"), então
// "dr jose osw" não achava nada (print do dono).
const ABREVIACOES: Record<string, string> = {
  dr: 'doutor', dra: 'doutora', av: 'avenida', r: 'rua', prof: 'professor', profa: 'professora',
  eng: 'engenheiro', cel: 'coronel', gen: 'general', cap: 'capitão', ten: 'tenente', pres: 'presidente',
  sto: 'santo', sta: 'santa', s: 'são', sra: 'senhora', pca: 'praça', pc: 'praça', 'pça': 'praça',
  jd: 'jardim', jdm: 'jardim', vl: 'vila', pq: 'parque', est: 'estrada', rod: 'rodovia', al: 'alameda',
  trav: 'travessa', tv: 'travessa', estr: 'estrada', mal: 'marechal', alm: 'almirante', dep: 'deputado',
  ver: 'vereador', gov: 'governador', pe: 'padre', fr: 'frei', d: 'dom',
};

/** "dr jose osw" → "doutor jose osw" (null quando não há o que trocar). */
export function expandirAbreviacoes(q: string): string | null {
  let mudou = false;
  const saida = q
    .split(/\s+/)
    .map((p) => {
      const chave = p.toLowerCase().replace(/\.$/, '');
      const longa = ABREVIACOES[chave];
      if (!longa) return p;
      mudou = true;
      return longa;
    })
    .join(' ');
  return mudou ? saida : null;
}

// Lembrança das buscas recentes (por instância do servidor): quem apaga uma
// letra e digita de novo, ou busca o mesmo lugar outro dia, não espera.
const CACHE = new Map<string, { quando: number; achados: Endereco[] }>();
const CACHE_MAX = 300;
const CACHE_MS = 24 * 3600_000;

/**
 * Busca; `perto` puxa os resultados pra perto de onde você está.
 *
 * Feita pra ir sendo digitada (2.51.2, dono: "demora MUITO"): só o Photon,
 * que entende palavra pela metade, com 3 s de limite. Vazio é resposta —
 * antes, vazio caía no Nominatim (até 5 s a mais, e ele não entende palavra
 * pela metade, então quase sempre voltava vazio também). O Nominatim só
 * entra quando o Photon FALHA (fora do ar), com a frase inteira.
 */
export async function buscarEndereco(q: string, perto?: { lat: number; lng: number }): Promise<Endereco[]> {
  const chave = `${q.trim().toLowerCase()}|${perto ? `${perto.lat.toFixed(2)},${perto.lng.toFixed(2)}` : ''}`;
  const lembrado = CACHE.get(chave);
  if (lembrado && Date.now() - lembrado.quando < CACHE_MS) return lembrado.achados;
  const achados = await buscarDeVerdade(q, perto);
  // Vazio não fica lembrado: pode ter sido o serviço fora do ar.
  if (!achados.length) return achados;
  if (CACHE.size >= CACHE_MAX) CACHE.delete(CACHE.keys().next().value!);
  CACHE.set(chave, { quando: Date.now(), achados });
  return achados;
}

// ------------------------------------------------------------ o que foi digitado

const simples = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * "rua são francisco 185, biritiba, poá" → rua "rua são francisco", número
 * "185" e o resto ("biritiba", "poá"). Sem número de casa, `null`. CEP
 * (5 dígitos + traço) não é número de casa.
 */
export function separarNumero(q: string): { rua: string; numero: string; resto: string[] } | null {
  const m = q.match(/^\s*([^,\d]*[a-zà-ú][^,\d]*?)[\s,]+(?:n[º°o.]?\s*)?(\d{1,5})(?![\d-])\s*(.*)$/i);
  if (!m) return null;
  const rua = m[1].replace(/[\s,]+$/, '').trim();
  if (rua.split(/\s+/).length < 2) return null; // "fatec 2" não é endereço
  const resto = m[3].split(/[,\-–]+/).map((p) => p.trim()).filter(Boolean);
  return { rua, numero: m[2], resto };
}

/**
 * Outra grafia comum do que foi digitado ("moji" → "mogi", "braz" →
 * "bras"): o mapa escreve de um jeito só e a busca não perdoa a troca.
 * `null` quando não há o que trocar.
 */
export function outraGrafia(q: string): string | null {
  const t = q
    .toLowerCase()
    .replace(/j([eiéí])/g, 'g$1')
    .replace(/([aeiouáéíóú])z\b/g, '$1s')
    .replace(/y/g, 'i')
    .replace(/ph/g, 'f');
  return t !== q.toLowerCase() ? t : null;
}

/** As palavras da rua digitada estão no nome do resultado? */
function mesmaRua(nome: string, rua: string): boolean {
  const n = simples(nome);
  const palavras = simples(expandirAbreviacoes(rua) ?? rua).split(/[^a-z0-9]+/).filter((p) => p.length >= 3);
  return palavras.length > 0 && palavras.every((p) => n.includes(p));
}

/**
 * Junta e ordena: com número digitado, o endereço com aquele número vem
 * primeiro; a rua sem o número vira "Rua Tal, 185" aproximado (no Brasil o
 * mapa aberto quase não tem número de casa — dono, 04/10: "Rua São
 * Francisco 185, Poá" não aparecia).
 */
export function ordenar(achados: Achado[], digitado: ReturnType<typeof separarNumero>): Endereco[] {
  let lista = semRepetidos(achados);
  if (digitado) {
    const exato = (a: Achado) => a.numeroDaCasa === digitado.numero && mesmaRua(a.detalhe + ' ' + a.nome, digitado.rua);
    const rua = (a: Achado) => !a.numeroDaCasa && (a.ehRua || mesmaRua(a.nome, digitado.rua)) && mesmaRua(a.nome, digitado.rua);
    const exatos = lista.filter(exato);
    const ruas = exatos.length
      ? []
      : lista.filter(rua).map((a) => ({ ...a, nome: `${a.nome}, ${digitado.numero}`.slice(0, 120), aproximado: true }));
    lista = [...exatos, ...ruas, ...lista.filter((a) => !exato(a) && !rua(a))];
  }
  return semRepetidos(lista)
    .slice(0, 6)
    .map(({ nome, detalhe, lat, lng, aproximado }) => (aproximado ? { nome, detalhe, lat, lng, aproximado } : { nome, detalhe, lat, lng }));
}

async function buscarDeVerdade(q: string, perto?: { lat: number; lng: number }): Promise<Endereco[]> {
  const foco = perto ? `&lat=${perto.lat.toFixed(4)}&lon=${perto.lng.toFixed(4)}` : '';
  const digitado = separarNumero(q);
  let falhou = 0;
  let tentativas = 0;
  const photon = (texto: string) => {
    tentativas++;
    return pedir(`https://photon.komoot.io/api/?q=${encodeURIComponent(texto)}&limit=6&bbox=${BRASIL}${foco}`, 3000)
      .then(lerPhoton)
      .catch(() => {
        falhou++;
        return [] as Achado[];
      });
  };
  const nominatim = (texto: string, limite: number) =>
    pedir(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&countrycodes=br&q=${encodeURIComponent(texto)}`,
      limite,
    )
      .then(lerNominatim)
      .catch(() => [] as Achado[]);

  // Tudo ao mesmo tempo: como digitou, por extenso ("dr" → doutor), com a
  // outra grafia ("moji" → mogi) e, com número de casa, a rua + a cidade
  // sem o número (o bairro e o número confundem a busca) e o Nominatim,
  // que lê endereço com número melhor que o Photon.
  const extenso = expandirAbreviacoes(q);
  const grafia = outraGrafia(extenso ?? q);
  const semNumero = digitado ? [digitado.rua, digitado.resto[digitado.resto.length - 1] ?? ''].join(' ').trim() : null;
  const listas = await Promise.all([
    extenso ? photon(extenso) : [],
    photon(q),
    grafia ? photon(grafia) : [],
    semNumero ? photon(expandirAbreviacoes(semNumero) ?? semNumero) : [],
    digitado ? nominatim(extenso ?? q, 3500) : [],
  ]);
  const achados = ordenar(listas.flat(), digitado);
  if (achados.length || falhou < tentativas) return achados;
  // Photon fora do ar: o Nominatim com a frase inteira.
  return ordenar(await nominatim(extenso ?? q, 5000), digitado);
}

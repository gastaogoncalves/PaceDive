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
}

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

function montar(nome: string, partes: string[], lat: number, lng: number): Endereco | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  const unicas = partes.filter((p, i) => p && p !== nome && partes.indexOf(p) === i);
  const n = nome || unicas.shift() || '';
  if (!n) return null;
  return { nome: n.slice(0, 120), detalhe: unicas.join(' · ').slice(0, 200), lat, lng };
}

function semRepetidos(lista: (Endereco | null)[]): Endereco[] {
  const vistos = new Set<string>();
  const out: Endereco[] = [];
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
export function lerPhoton(json: unknown): Endereco[] {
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
      );
    }),
  );
}

/** Resposta do Nominatim (jsonv2 com addressdetails) → endereços. */
export function lerNominatim(json: unknown): Endereco[] {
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

async function pedir(url: string): Promise<unknown> {
  const r = await fetch(url, { headers: { 'User-Agent': IDENTIDADE, 'Accept-Language': 'pt-BR' }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error(`busca respondeu ${r.status}`);
  return r.json();
}

/** Busca; `perto` puxa os resultados pra perto de onde você está. */
export async function buscarEndereco(q: string, perto?: { lat: number; lng: number }): Promise<Endereco[]> {
  const foco = perto ? `&lat=${perto.lat.toFixed(4)}&lon=${perto.lng.toFixed(4)}` : '';
  try {
    const achados = lerPhoton(
      await pedir(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&bbox=${BRASIL}${foco}`),
    );
    if (achados.length) return achados;
  } catch {
    // cai pro Nominatim
  }
  try {
    return lerNominatim(
      await pedir(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&countrycodes=br&q=${encodeURIComponent(q)}`,
      ),
    );
  } catch {
    return [];
  }
}

import { enderecoComoTexto, lerNominatim, lerPhoton, expandirAbreviacoes, ordenar, outraGrafia, separarNumero } from '../geocodificar';

// Respostas no formato documentado do Photon (GeoJSON) e do Nominatim
// (jsonv2 + addressdetails). A nuvem do Claude não alcança os dois, então o
// formato é conferido aqui com exemplos.

const falhas: string[] = [];
const conferir = (ok: boolean, msg: string) => {
  if (!ok) falhas.push(msg);
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${msg}`);
};

const photon = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-46.1893, -23.5163] },
      properties: {
        name: 'Fatec Mogi das Cruzes',
        street: 'Rua Carlos Barattino',
        housenumber: '908',
        district: 'Vila Nova Mogilar',
        city: 'Mogi das Cruzes',
        state: 'São Paulo',
        country: 'Brasil',
        osm_value: 'college',
      },
    },
    // repetido (o OSM às vezes tem o prédio e o terreno)
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-46.1894, -23.5164] },
      properties: { name: 'Fatec Mogi das Cruzes', street: 'Rua Carlos Barattino', housenumber: '908', district: 'Vila Nova Mogilar', city: 'Mogi das Cruzes', state: 'São Paulo' },
    },
    // rua sem nome próprio: vira "rua, número"
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-46.18, -23.52] },
      properties: { street: 'Avenida Voluntário Fernando Pinheiro Franco', housenumber: '100', city: 'Mogi das Cruzes', state: 'São Paulo' },
    },
    { type: 'Feature', geometry: { type: 'Point', coordinates: ['x'] }, properties: { name: 'quebrado' } },
  ],
};
const p = lerPhoton(photon);
conferir(p.length === 2, `photon: 2 resultados (repetido e quebrado saem) — veio ${p.length}`);
conferir(p[0].nome === 'Fatec Mogi das Cruzes' && p[0].lat === -23.5163 && p[0].lng === -46.1893, 'photon: nome e coordenadas (lat/lng na ordem certa)');
conferir(p[0].detalhe === 'Rua Carlos Barattino, 908 · Vila Nova Mogilar · Mogi das Cruzes · SP', `photon: detalhe com UF — ${p[0].detalhe}`);
conferir(p[1].nome === 'Avenida Voluntário Fernando Pinheiro Franco, 100' && p[1].detalhe === 'Mogi das Cruzes · SP', `photon: sem nome vira a rua — ${p[1].nome} | ${p[1].detalhe}`);
conferir(lerPhoton({}).length === 0 && lerPhoton(null).length === 0, 'photon: resposta estranha vira lista vazia');

const nominatim = [
  {
    lat: '-23.5163',
    lon: '-46.1893',
    name: 'Fatec Mogi das Cruzes',
    display_name: 'Fatec Mogi das Cruzes, 908, Rua Carlos Barattino, Vila Nova Mogilar, Mogi das Cruzes, São Paulo, Brasil',
    address: { house_number: '908', road: 'Rua Carlos Barattino', suburb: 'Vila Nova Mogilar', town: 'Mogi das Cruzes', state: 'São Paulo' },
  },
  { lat: 'abc', lon: '1', name: 'x' },
];
const n = lerNominatim(nominatim);
conferir(n.length === 1 && n[0].lat === -23.5163 && n[0].lng === -46.1893, 'nominatim: texto vira número; inválido sai');
conferir(n[0].detalhe === 'Rua Carlos Barattino, 908 · Vila Nova Mogilar · Mogi das Cruzes · SP', `nominatim: town conta como cidade — ${n[0].detalhe}`);
conferir(enderecoComoTexto(n[0]) === 'Fatec Mogi das Cruzes · Rua Carlos Barattino, 908 · Vila Nova Mogilar · Mogi das Cruzes · SP', 'texto guardado no lugar');

conferir(expandirAbreviacoes('dr jose osw') === 'doutor jose osw', 'abreviação: dr → doutor (print do dono)');
conferir(expandirAbreviacoes('Av. Paulista 1000') === 'avenida Paulista 1000', 'abreviação: Av. com ponto');
conferir(expandirAbreviacoes('fatec mogi') === null, 'sem abreviação: busca como digitou');

// Endereço com número (dono, 04/10: "rua São Francisco 185, Biritiba, Poá").
{
  const d = separarNumero('rua São Francisco 185, Biritiba, Poá');
  conferir(d?.rua === 'rua São Francisco' && d?.numero === '185' && d?.resto.join('|') === 'Biritiba|Poá', 'separa rua, número e resto');
  conferir(separarNumero('Av. Paulista, 1000')?.numero === '1000', 'número depois da vírgula');
  conferir(separarNumero('fatec mogi') === null, 'sem número: null');
  conferir(separarNumero('rua tal 08730-000') === null, 'CEP não é número de casa');
  conferir(separarNumero('fatec 2') === null, 'uma palavra + número não é endereço');

  const rua = lerPhoton({
    features: [
      { geometry: { coordinates: [-46.33, -23.52] }, properties: { name: 'Rua São Francisco', osm_key: 'highway', district: 'Biritiba', city: 'Poá', state: 'São Paulo' } },
      { geometry: { coordinates: [-46.5, -23.6] }, properties: { name: 'Igreja São Francisco', city: 'São Paulo', state: 'São Paulo' } },
    ],
  });
  const r = ordenar(rua, separarNumero('rua sao francisco 185, biritiba, poa'));
  conferir(r[0].nome === 'Rua São Francisco, 185' && r[0].aproximado === true, 'rua sem número no mapa vira "Rua São Francisco, 185" aproximado');
  conferir(r[1].nome === 'Igreja São Francisco' && !r[1].aproximado, 'o resto vem depois, sem marca');

  const comNumero = lerPhoton({
    features: [
      { geometry: { coordinates: [-46.33, -23.52] }, properties: { name: 'Rua São Francisco', osm_key: 'highway', city: 'Poá', state: 'São Paulo' } },
      { geometry: { coordinates: [-46.331, -23.521] }, properties: { street: 'Rua São Francisco', housenumber: '185', city: 'Poá', state: 'São Paulo' } },
    ],
  });
  const e = ordenar(comNumero, separarNumero('rua sao francisco 185 poa'));
  conferir(e[0].nome === 'Rua São Francisco, 185' && !e[0].aproximado && e[0].lat === -23.521, 'com o número no mapa, o exato vem primeiro');
  conferir(e.length === 1 && !('numeroDaCasa' in e[0]), 'a rua sem número sai quando há o exato; campos internos não saem');
}

conferir(outraGrafia('fatec moji') === 'fatec mogi', 'grafia: moji → mogi');
conferir(outraGrafia('academia braz') === 'academia bras', 'grafia: braz → bras');
conferir(outraGrafia('fatec mogi') === null, 'grafia: nada a trocar');

console.log(`\n${falhas.length ? `${falhas.length} falha(s)` : 'tudo certo'}`);
process.exit(falhas.length ? 1 : 0);

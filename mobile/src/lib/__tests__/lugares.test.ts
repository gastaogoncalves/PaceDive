// Lugares do Contador: distância, chegada pelo GPS, eventos aplicados ao
// cronômetro (mesmo com o app fechado) e rotas de ida e volta.

import { agruparPorSetor, chegou, chegouComCerteza, destinos, enderecoCombina, distanciaMetros, ehIda, filtrarLugares, lerPosicao, macroRotas, setorDe, type Lugar } from '../lugares';
import { aplicarEventos, decorrido, iniciar, type Registro } from '../contador';

let falhas = 0;
function igual<T>(obtido: T, esperado: T, descricao: string) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${descricao}${ok ? '' : `  esperado=${JSON.stringify(esperado)} obtido=${JSON.stringify(obtido)}`}`);
}

const MIN = 60_000;
// Praça da Sé → Av. Paulista (MASP): ~2,5 km em linha reta.
const se = { lat: -23.5503, lng: -46.6339 };
const masp = { lat: -23.5614, lng: -46.6559 };

console.log('--- distância ---');
{
  const d = distanciaMetros(se, masp);
  igual(d > 2400 && d < 2700, true, `Sé → MASP ~2,5 km (${Math.round(d)} m)`);
  igual(distanciaMetros(se, se), 0, 'mesmo ponto: 0 m');
}

const faculdade: Lugar = { id: 1, nome: 'Faculdade', lat: masp.lat, lng: masp.lng, raio: 150 };
const estacao: Lugar = { id: 2, nome: 'Estação', lat: -23.5557, lng: -46.6450, raio: 150 };

console.log('\n--- chegada ---');
igual(chegou({ ...masp, precisao: 20, em: 0 }, faculdade), true, 'em cima do lugar: chegou');
igual(chegou({ lat: masp.lat + 0.0009, lng: masp.lng, precisao: 20, em: 0 }, faculdade), true, '~100 m: dentro do raio de 150');
igual(chegou({ lat: masp.lat + 0.003, lng: masp.lng, precisao: 20, em: 0 }, faculdade), false, '~330 m: ainda não');
igual(chegou({ ...masp, precisao: 800, em: 0 }, faculdade), false, 'GPS com 800 m de erro não conta');
igual(chegou({ lat: masp.lat + 0.0016, lng: masp.lng, precisao: 60, em: 0 }, faculdade), true, '~180 m com GPS errando 60 m (dentro de prédio): chegou');
igual(chegou({ lat: masp.lat + 0.0021, lng: masp.lng, precisao: 100, em: 0 }, faculdade), false, '~235 m: nem com GPS errando 100 m');
igual(chegou({ lat: masp.lat + 0.0016, lng: masp.lng, precisao: 10, em: 0 }, faculdade), false, '~180 m com GPS bom: ainda não');

console.log('\n--- vigia: pontos e chegada ---');
{
  const v = { destino: faculdade, pontos: [estacao] };
  igual(lerPosicao(v, { ...se, em: 1 }, []), [], 'longe de tudo: nada');
  igual(lerPosicao(v, { lat: estacao.lat, lng: estacao.lng, em: 2 }, []), [{ tipo: 'ponto', nome: 'Estação', em: 2 }], 'passou na estação: marca o ponto');
  igual(lerPosicao(v, { lat: estacao.lat, lng: estacao.lng, em: 3 }, ['estação']), [], 'estação já marcada: não repete');
  igual(lerPosicao(v, { ...masp, em: 4 }, ['estação']), [{ tipo: 'chegada', nome: 'Faculdade', em: 4 }], 'chegou na faculdade');
}

console.log('\n--- eventos aplicados ao cronômetro (app fechado no caminho) ---');
{
  const c = iniciar('Casa → Faculdade', 0, 'moto');
  const { crono, chegou: fim } = aplicarEventos(c, [
    { tipo: 'chegada', nome: 'Faculdade', em: 40 * MIN },
    { tipo: 'ponto', nome: 'Estação', em: 12 * MIN },
  ]);
  igual(crono.marcas?.[0], { nome: 'Estação', ms: 12 * MIN, meio: 'moto' }, 'ponto entra com o tempo da hora em que passou');
  igual(fim, true, 'chegada encerra');
  igual(decorrido(crono, 90 * MIN), 40 * MIN, 'o tempo para na hora da chegada, não na hora de abrir o app');
  const antes = aplicarEventos(iniciar('X', 10 * MIN), [{ tipo: 'chegada', nome: 'X', em: 5 * MIN }]);
  igual(antes.chegou, false, 'evento de antes do início (medição velha) é ignorado');
}

console.log('\n--- rotas de ida e volta ---');
{
  const r = (id: number, label: string, dia: string, min: number, mode: Registro['mode'] = 'moto'): Registro => ({
    id, label, startedAt: `2026-09-${dia}T10:00:00Z`, seconds: min * 60, millis: min * MIN, mode,
  });
  const rotas = macroRotas([
    r(1, 'Casa → Faculdade', '28', 40),
    r(2, 'Faculdade → Casa', '28', 50, 'trem'),
    r(3, 'casa → faculdade', '27', 36),
    r(4, 'Faculdade → Casa', '26', 44, 'trem'),
    r(5, 'Trabalho → Academia', '25', 12, 'a_pe'),
    r(6, 'Corrida', '24', 30),
  ]);
  igual(rotas.length, 2, 'dois pares (a medição sem pontas fica de fora)');
  const fac = rotas[0];
  igual([fac.a, fac.b], ['Casa', 'Faculdade'], 'ida sai de casa');
  igual(fac.ida && { vezes: fac.ida.vezes, media: fac.ida.media, melhor: fac.ida.melhor }, { vezes: 2, media: 38 * MIN, melhor: 36 * MIN }, 'ida: média das duas');
  igual(fac.volta && { vezes: fac.volta.vezes, media: fac.volta.media, meio: fac.volta.meio }, { vezes: 2, media: 47 * MIN, meio: 'trem' }, 'volta: média e meio mais usado');
  igual(fac.historico.map((x) => x.id), [1, 2, 3, 4], 'histórico dos dois sentidos, do mais novo');
  igual(ehIda(fac, fac.historico[1]), false, 'Faculdade → Casa é volta');
  const trab = rotas[1];
  igual(trab.volta, null, 'rota só com ida: volta vazia');
}

console.log('--- setores ---');
{
  const L = (id: number, nome: string, setor: string | null = null): Lugar => ({ id, nome, lat: 0, lng: 0, raio: 150, setor });
  const lugares = [
    L(1, 'Minha casa', 'Casa'),
    L(2, 'Casa da namorada', 'Casa'),
    L(3, 'Fábrica', 'Trabalho'),
    L(4, 'Escritório', 'Trabalho'),
    L(5, 'Poá', 'Academia'),
    L(6, 'Smart Fit Centro', 'Academia'),
    L(7, 'Academia Braz'),
    L(8, 'Estacao'),
    L(9, 'Padaria'),
    L(10, 'Mercado', 'Compras'),
  ];
  igual(setorDe(lugares[6]), 'Academia', 'lugar antigo sem setor: "Academia Braz" → Academia');
  igual(setorDe(lugares[7]), 'Estação', 'sem acento também: "Estacao" → Estação');
  igual(setorDe(lugares[8]), 'Outros', 'sem pista no nome → Outros');
  const g = agruparPorSetor(lugares);
  igual(
    g.map((x) => x.setor),
    ['Casa', 'Trabalho', 'Academia', 'Estação', 'Compras', 'Outros'],
    'ordem: os de sempre, depois os seus, Outros no fim',
  );
  igual(g[2].lugares.map((l) => l.nome), ['Academia Braz', 'Poá', 'Smart Fit Centro'], 'as três academias juntas');
  const casa = filtrarLugares(lugares, 'casa');
  igual(casa.map((x) => [x.setor, x.lugares.map((l) => l.nome)]), [['Casa', ['Casa da namorada', 'Minha casa']]], 'digitar "casa": as duas casas');
  igual(filtrarLugares(lugares, 'poa').map((x) => x.lugares.map((l) => l.nome)), [['Poá']], 'digitar "poa" acha "Poá" (sem acento)');
  igual(filtrarLugares(lugares, 'ACADEMIA')[0].lugares.length, 3, 'maiúscula tanto faz: 3 academias');
  igual(filtrarLugares(lugares, 'xyz'), [], 'nada bate: nada');
  igual(filtrarLugares(lugares, '').length, 6, 'sem texto: todos os setores');
}

// Setor deduzido pelo tipo de lugar (endereços da busca não têm setor).
igual(setorDe({ nome: 'Fatec Mogi das Cruzes' }), 'Faculdade', 'Fatec → Faculdade');
igual(setorDe({ nome: 'Etec de Ferraz de Vasconcelos' }), 'Faculdade', 'Etec → Faculdade');
igual(setorDe({ nome: 'Mogi Shopping' }), 'Compras', 'Shopping → Compras');
igual(setorDe({ nome: 'Rua São Francisco' }), 'Outros', 'rua sem tipo → Outros');
igual(setorDe({ nome: 'Fatec Mogi', setor: 'Trabalho' }), 'Trabalho', 'setor escolhido vence');

// Busca de endereço: só fica na tela o que combina com o texto de agora.
{
  const fatec = { nome: 'Fatec Mogi das Cruzes', detalhe: 'Rua Carlos Barattino · Mogi das Cruzes · SP' };
  const etec = { nome: 'Etec de Ferraz de Vasconcelos', detalhe: 'Ferraz de Vasconcelos · SP' };
  const rua = { nome: 'Rua Doutor José Oswaldo Cruz', detalhe: 'Mogi das Cruzes · SP' };
  const casos: [boolean, boolean, string][] = [
    [enderecoCombina(fatec, 'etec ferraz de vasconcelos'), false, 'Fatec some quando já está escrito "etec ferraz…"'],
    [enderecoCombina(etec, 'etec ferraz de vasc'), true, 'Etec combina pela metade da palavra'],
    [enderecoCombina(etec, 'etec ferraz'), true, 'Etec combina com "etec ferraz"'],
    [enderecoCombina(rua, 'dr jose osw'), true, '"dr" é abreviação e não precisa bater'],
    [enderecoCombina(rua, 'jose osvaldo'), false, 'palavra diferente não combina'],
    [enderecoCombina({ nome: 'Fatec Mogi das Cruzes', detalhe: '' }, 'fatec moji'), true, '"moji" combina com Mogi'],
    [enderecoCombina({ nome: 'Rua São Francisco, 185', detalhe: 'Biritiba · Poá · SP' }, 'rua são francisco 185, biritiba, poá'), true, 'número da casa não precisa bater'],
    [enderecoCombina({ nome: 'Rua São Francisco, 185', detalhe: 'Jardim Nova Poá · Poá · SP' }, 'rua sao francisco 185 biritiba poa'), true, 'bairro com outro nome: uma palavra pode faltar'],
  ];
  for (const [obtido, esperado, d] of casos) igual(obtido, esperado, d);
}

// Destinos: cada destino com quanto leva de cada origem.
{
  const reg = (id: number, label: string, s: number, dia: number, mode: 'a_pe' | 'trem' | null = null) => ({
    id, label, startedAt: `2026-10-0${dia}T08:00:00Z`, seconds: s, millis: null, mode,
  });
  const ds = destinos([
    reg(1, 'Casa → Fatec Mogi', 3000, 1, 'trem'),
    reg(2, 'casa → fatec mogi', 2000, 2, 'trem'),
    reg(3, 'Trabalho → Fatec Mogi', 1200, 3, 'a_pe'),
    reg(4, 'Fatec Mogi → Casa', 2600, 4),
    reg(5, 'Corrida', 1800, 5),
  ]);
  igual(ds.map((d) => d.nome).join(','), 'Casa,Fatec Mogi', 'destinos pelo uso mais recente; sem pontas fica fora');
  const fatec = ds[1];
  igual(fatec.origens.map((o) => o.nome).join(','), 'Casa,Trabalho', 'origem mais usada primeiro');
  igual(fatec.origens[0].media, 2500000, 'média em ms');
  igual(fatec.origens[0].melhor, 2000000, 'melhor em ms');
  igual(fatec.origens[0].meio, 'trem', 'meio mais usado');
  igual(fatec.origens[0].rotaId, 'casa|fatec mogi', 'abre a rota do par');
}

// Chegada com certeza: uma leitura basta (parado no destino não vem outra).
{
  const fatec = { id: 1, nome: 'Fatec', lat: -23.5163, lng: -46.1893, raio: 150 };
  igual(chegouComCerteza({ lat: -23.5163, lng: -46.1893, precisao: 12, em: 0 }, fatec), true, 'no meio do lugar, GPS bom: chegou com certeza');
  igual(chegouComCerteza({ lat: -23.5175, lng: -46.1893, precisao: 30, em: 0 }, fatec), false, 'na borda (133 m + 30 de erro): espera a 2ª leitura');
  igual(chegouComCerteza({ lat: -23.5163, lng: -46.1893, precisao: 80, em: 0 }, fatec), false, 'GPS impreciso não decide sozinho');
  igual(chegouComCerteza({ lat: -23.5163, lng: -46.1893, precisao: null, em: 0 }, fatec), false, 'sem precisão não decide sozinho');
}

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

// Entende o nome de produto que vem na nota fiscal.
//
// "REF SPRITE 350ML" e "LEITE ITALAC INT 1L" são escritos pro cupom caber em
// 40 colunas: tudo abreviado, sem acento, marca no meio. Pra comparar preço
// entre compras eu preciso saber que "LEITE ITALAC INT 1L" e "LEITE JUSSARA
// INTEGRAL 1L" são A MESMA COISA de marcas diferentes.
//
// A chave de agrupamento é: categoria + qualificador + variante + unidade base,
// SEM a marca — é exatamente a marca que a gente quer comparar.
//
// Determinístico de novo, e pelo mesmo motivo dos outros: nome de produto de
// supermercado é vocabulário pequeno e repetitivo.

export interface Produto {
  descricaoOriginal: string;
  categoria: string | null;
  marca: string | null;
  variante: string | null;
  /** Segunda palavra descritiva: é ela que separa "creme de leite" de "creme dental". */
  qualificador: string | null;
  /** Ex.: { valor: 350, unidade: 'ml' } */
  tamanho: { valor: number; unidade: string } | null;
  /** Quantidade na unidade base (litro ou quilo), pra comparar preço. */
  quantidadeBase: number | null;
  unidadeBase: 'L' | 'kg' | 'un' | null;
  /** categoria+variante+tamanho, sem marca. null quando não reconheço. */
  cluster: string | null;
  /**
   * Se o leitor SABE o que é. Sem saber, a "categoria" é só a primeira
   * palavra do nome ("XPTO 123" → "xpto") — serve pra agrupar o mesmo item
   * consigo mesmo, mas é um produto sem categoria de verdade (vai pro
   * relatório "Sem categoria").
   */
  reconhecido: boolean;
}

// Abreviações de cupom. Sem isso "REF" nunca vira refrigerante.
const ABREVIACOES: Record<string, string> = {
  REF: 'refrigerante', REFRIG: 'refrigerante', REFRI: 'refrigerante', REFR: 'refrigerante',
  INT: 'integral', DESN: 'desnatado', SEMI: 'semidesnatado', SEMIDESN: 'semidesnatado',
  ACH: 'achocolatado', BISC: 'biscoito', BOLAC: 'bolacha', CHOC: 'chocolate',
  DET: 'detergente', SAB: 'sabao', SABON: 'sabonete', AMAC: 'amaciante',
  PAP: 'papel', HIG: 'higienico', ABS: 'absorvente', DESOD: 'desodorante',
  CREM: 'creme', MANT: 'manteiga', MARG: 'margarina', REQ: 'requeijao',
  IOG: 'iogurte', MUSS: 'mussarela', PRES: 'presunto', LING: 'linguica',
  FRAN: 'frango', CARN: 'carne', PEIX: 'peixe', FIL: 'file',
  MAC: 'macarrao', FAR: 'farinha', ACUC: 'acucar', OL: 'oleo',
  CAF: 'cafe', SUC: 'suco', CERV: 'cerveja', AG: 'agua',
  TOM: 'tomate', CEB: 'cebola', BAT: 'batata', CEN: 'cenoura',
  LT: 'lata', PET: 'pet', PC: 'pacote', UN: 'unidade', KG: 'kg',
  // A partir daqui: abreviações que apareceram nas notas reais. Sem elas,
  // "LTE INT PAULISTA 1L" e "LEITE ITALAC INT 1L" são leite escrito de dois
  // jeitos e nunca se comparam.
  LTE: 'leite', LEI: 'leite', ARR: 'arroz', FEIJ: 'feijao', FEIJAO: 'feijao',
  AZE: 'azeitona', PEI: 'peito', SBT: 'sabonete', AM: 'amaciante',
  CD: 'creme dental', MOST: 'mostarda', CAT: 'catchup', CERVEJ: 'cerveja',
  ESC: 'escova', ESP: 'esponja', PRAT: 'prato', GUARD: 'guardanapo',
  AL: 'aluminio', CP: 'copo', SAC: 'saco', PIM: 'pimenta', FERM: 'fermento',
  FM: 'fermento', LI: 'linguica', CAL: 'calabresa', HAMB: 'hamburguer',
  // PAO fora de propósito: sabendo que "PAO" é pão, a primeira palavra bastava
  // e pão de alho passava a ser comparado com pão de forma e tortilha. Como
  // sigla desconhecida, a segunda palavra entra na chave e os três se separam.
  CHA: 'cha', SAL: 'sal', COCO: 'coco', AC: 'acucar',
  ACHOC: 'achocolatado', TEMP: 'tempero', TOALHA: 'toalha', VELA: 'vela',
  FILTRO: 'filtro', LUVA: 'luva', FILME: 'filme', PANO: 'pano',
};

// REF é as duas coisas: "REF SPRITE" é refrigerante, "AC REF UNIAO" é açúcar
// REFINADO. A posição resolve — refrigerante só quando abre a descrição.
const ABREVIACOES_NAO_INICIAIS: Record<string, string> = {
  REF: 'refinado', REFRIG: 'refinado',
};

// As junções acima viram uma palavra só; aqui elas voltam a ser legíveis.
const COMPOSTAS: Record<string, string> = {
  CREMEDENTAL: 'creme dental',
  TIRAMANCHAS: 'tira manchas',
  LEITECONDENSADO: 'leite condensado',
  PAPELHIGIENICO: 'papel higienico',
  PAPELMANTEIGA: 'papel manteiga',
  PAPELALUMINIO: 'papel aluminio',
  FARINHATRIGO: 'farinha de trigo',
  ACUCARREFINADO: 'acucar refinado',
  BATATAPALHA: 'batata palha',
};

// Marcas comuns de supermercado. A lista não precisa ser completa: marca que
// eu não conheço fica como parte da descrição e o agrupamento só fica mais
// específico, nunca errado.
const MARCAS = [
  'ITALAC', 'JUSSARA', 'PIRACANJUBA', 'PARMALAT', 'ELEGE', 'TIROL', 'BATAVO',
  'NESTLE', 'DANONE', 'VIGOR', 'TIROLEZ', 'PRESIDENT', 'POLENGHI', 'SADIA',
  'PERDIGAO', 'SEARA', 'AURORA', 'FRIBOI', 'SWIFT', 'COPACOL',
  // GUARANA saiu: é sabor, não marca. Enquanto estava aqui, "KUAT GUARANA" e
  // "GUARANA ANTARC" perdiam a marca de verdade e viravam grupos diferentes.
  'COCA COLA', 'COCA', 'PEPSI', 'SPRITE', 'FANTA', 'ANTARCTICA', 'ANTARC',
  'KUAT', 'SUKITA', 'DOLLY',
  'SCHWEPPES', 'DELL VALLE', 'DEL VALLE', 'SUKITA', 'H2OH',
  'SKOL', 'BRAHMA', 'HEINEKEN', 'ITAIPAVA', 'AMSTEL', 'BUDWEISER', 'STELLA',
  'TIO JOAO', 'CAMIL', 'PRATO FINO', 'NAMORADO', 'KICALDO', 'BROTO LEGAL',
  'SOYA', 'LIZA', 'CONCORDIA', 'SADIA', 'QUALY', 'DELICIA', 'PRIMOR',
  'NESCAU', 'TODDY', 'OVOMALTINE', 'MILO',
  'PILAO', 'MELITTA', 'TRES CORACOES', '3 CORACOES', 'DAMASCO',
  'OMO', 'ARIEL', 'TIXAN', 'YPE', 'MINUANO', 'LIMPOL', 'VEJA', 'PINHO SOL',
  'DOWNY', 'COMFORT', 'FOFO', 'MON BIJOU',
  'NEVE', 'PERSONAL', 'SUAVE', 'PAMPERS', 'HUGGIES', 'ALWAYS', 'INTIMUS',
  'COLGATE', 'ORAL B', 'SORRISO', 'CLOSE UP', 'REXONA', 'NIVEA', 'DOVE',
  'SEDA', 'PANTENE', 'CLEAR', 'HEAD SHOULDERS', 'ELSEVE',
  'BAUDUCCO', 'NESTLE', 'TRAKINAS', 'OREO', 'PASSATEMPO', 'NEGRESCO',
  'RENATA', 'ADRIA', 'BARILLA', 'GALO', 'FUGINI', 'QUERO', 'HEINZ', 'HELLMANNS',
  'KNORR', 'MAGGI', 'AJINOMOTO', 'SAZON', 'ARISCO',
  // Vistas nas notas reais. Marca que eu não conheço não quebra nada, só
  // deixa o agrupamento mais específico do que precisava — mas "REQ ITAMBE" e
  // "REQ DANONE" deixavam de ser o mesmo requeijão por causa disso.
  'ITAMBE', 'FRIMESA', 'PAULISTA', 'MARILAN', 'NISSIN', 'YOKI', 'KARIS',
  'BRIGITTA', 'COLG', 'JOHN', 'JOHNSON', 'ASSIM', 'PETRA', 'SOCOC', 'IPAN',
  'TERRINHA', 'LEBRE', 'NENE', 'GRANO', 'MILI', 'YURI', 'TOALEX', 'GUARU',
  'WYDA', 'BOMPACK', 'BOMPA', 'ALTAC', 'CEPERA', 'CEPE', 'SALSAR', 'MAMMA',
  'NITA', 'FARINA', 'UNIAO', 'LEAO', 'MATTE LEAO', 'KLEENEX', 'BRILHEX',
  'SEARA', 'ITAIQUA', 'MEDFIO', 'BENTA', 'ASTECA', 'GOLD', 'FEST', 'UAU',
  // Da lista de compras que o dono mandou (01/10/2026).
  'MONSTER', 'RED BULL', 'TNT', 'BURN', 'NINHO', 'PIRAQUE', 'GALLO', 'ANDORINHA', 'COQUEIRO',
  'GOMES COSTA', 'GOMES DA COSTA', 'LACTA', 'SNICKERS', 'GAROTO', 'HERSHEYS', 'HALLS', 'FINI',
  'TRES CORAC', 'CABOCLO', 'LOR', 'NESCAFE', 'CISNE', 'CASTELO', 'BONARE', 'POMAROLA', 'MCCAIN',
  'PULLMAN', 'WICKBOLD', 'VITARELLA', 'CATUPIRY', 'CRYSTAL', 'BONAFONT', 'MINALBA', 'MAGUARY',
  'NAT ONE', 'NUTRINEC', 'PEDIGREE', 'WHISKAS', 'ROYAL CANIN', 'PREMIER', 'SPECIAL DOG', 'PIPICAT',
  'VIVA VERDE', 'DENTASTIX', 'QBOA', 'CANDIDA', 'CIF', 'BOMBRIL', 'SCOTCH BRITE', 'LUX', 'FRANCIS',
  'SENSODYNE', 'SUNDOWN', 'APOLO', 'BAND AID', 'KIKKOMAN', 'CARAVELAS', 'CORCOVADO', 'SNOB',
  'BRILHANTE', 'SKOL BEATS', 'STELLA ARTOIS', 'KIT KAT', 'CENTRUM', 'NEOSALDINA', 'DORFLEX',
  'OREO', 'NESTLE', 'KUAT', 'GUARANA ANT', 'LIMPOL', 'INTIMUS',
];

// Quando a marca já diz o que é o produto e a descrição não tem palavra de
// categoria: "COCA ORIGINAL 2,5L" não contém "refrigerante" em lugar nenhum.
const CATEGORIA_POR_MARCA: Record<string, string> = {
  'COCA COLA': 'refrigerante', COCA: 'refrigerante', PEPSI: 'refrigerante',
  SPRITE: 'refrigerante', FANTA: 'refrigerante', KUAT: 'refrigerante',
  SUKITA: 'refrigerante', DOLLY: 'refrigerante', SCHWEPPES: 'refrigerante',
  ANTARCTICA: 'refrigerante', ANTARC: 'refrigerante',
  SKOL: 'cerveja', BRAHMA: 'cerveja', HEINEKEN: 'cerveja', ITAIPAVA: 'cerveja',
  AMSTEL: 'cerveja', BUDWEISER: 'cerveja', STELLA: 'cerveja', PETRA: 'cerveja',
};

const normalizar = (s: string) =>
  s.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

// Abreviações que só significam alguma coisa em PAR. "CR D" é creme dental;
// separadas, "CR" é creme qualquer e "D" nem sobrevive ao filtro de uma letra.
// Sem isso, "CR D COLG 90G" e "CD COLG TRIP 90G" — o mesmo creme dental
// Colgate, escrito de dois jeitos no mesmo mercado — ficavam em grupos
// diferentes.
const PARES: Array<[RegExp, string]> = [
  [/\bCR D\b/g, 'CREMEDENTAL'],
  [/\bCD\b/g, 'CREMEDENTAL'],
  [/\bT MANCHAS?\b/g, 'TIRAMANCHAS'],
  [/\bT MAN\b/g, 'TIRAMANCHAS'],
  [/\bL COND\b/g, 'LEITECONDENSADO'],
  [/\bLEIT COND\b/g, 'LEITECONDENSADO'],
  [/\bP HIG\b/g, 'PAPELHIGIENICO'],
  [/\bPAP HIG\b/g, 'PAPELHIGIENICO'],
  [/\bPAP MANT\b/g, 'PAPELMANTEIGA'],
  [/\bP AL\b/g, 'PAPELALUMINIO'],
  [/\bPAP AL\b/g, 'PAPELALUMINIO'],
  [/\bF TR\b/g, 'FARINHATRIGO'],
  [/\bFAR TRIGO\b/g, 'FARINHATRIGO'],
  [/\bAC REF\b/g, 'ACUCARREFINADO'],
  [/\bBAT PALHA\b/g, 'BATATAPALHA'],
];

const juntarPares = (s: string) => PARES.reduce((t, [de, para]) => t.replace(de, para), s);

/** Acha o tamanho: 350ML, 1L, 2,5KG, 500G, 12UN. */
function extrairTamanho(texto: string): { valor: number; unidade: string; resto: string } | null {
  // K vale por KG: "SASSAMI AURORA BJ 1K" e "FILE COXA S/C AUR 3K" são quilos,
  // e sem isso ficavam sem preço por unidade — logo, fora de toda comparação.
  const m = texto.match(/\b(\d+(?:[.,]\d+)?)\s*(ML|LT|KG|GR|UND|UN|PC|CX|L|G|K)\b/i);
  if (!m) return null;
  const valor = parseFloat(m[1].replace(',', '.'));
  if (!Number.isFinite(valor) || valor <= 0) return null;

  const bruta = m[2].toUpperCase();
  const unidade =
    bruta === 'LT' ? 'L' : bruta === 'GR' ? 'G' : bruta === 'UND' ? 'UN' : bruta === 'K' ? 'KG' : bruta;
  return { valor, unidade, resto: texto.replace(m[0], ' ') };
}

/** Converte pra litro ou quilo, pra comparar preço entre tamanhos diferentes. */
function paraBase(valor: number, unidade: string): { qtd: number; base: 'L' | 'kg' | 'un' } {
  switch (unidade) {
    case 'ML': return { qtd: valor / 1000, base: 'L' };
    case 'L': return { qtd: valor, base: 'L' };
    case 'G': return { qtd: valor / 1000, base: 'kg' };
    case 'KG': return { qtd: valor, base: 'kg' };
    default: return { qtd: valor, base: 'un' };
  }
}

// Variantes que MUDAM o produto: leite integral e desnatado não são o mesmo
// item, então entram na chave de agrupamento.
const VARIANTES = [
  'integral', 'desnatado', 'semidesnatado', 'zero', 'diet', 'light',
  'sem lactose', 'sem gluten', 'organico', 'branco', 'integral',
];

// ------------------------------------------------------------ catálogo
//
// O leitor por "primeira palavra" não dá conta de nome de cupom de verdade:
// "CARNE BOV PATINHO KG" e "CARNE BOV ALCATRA" viravam o mesmo produto (o
// corte é o que muda o preço), "BEB MISTA SKOL BEATS" virava cerveja, "CREME
// LEITE" e "CREME DENT" eram os dois "creme", e Coca, Fanta e Guaraná eram o
// mesmo refrigerante. O catálogo abaixo diz o QUE é o produto e o que o
// DIFERENCIA (sabor, corte, integral…), olhando a descrição inteira. A ordem
// importa: o mais específico vem antes ("SACHE WHISKAS FRANGO" é sachê, não
// frango). O que não casar aqui cai no leitor antigo, palavra a palavra.

type Variantes = [RegExp, string][];
interface Regra {
  re: RegExp;
  categoria: string | ((t: string) => string);
  variantes?: Variantes;
  /** Junta TODAS as variantes que casarem (sabor + zero), em vez da primeira. */
  somar?: boolean;
}

const ZERO: [RegExp, string] = [/\b(ZERO|DIET|LIGHT|SEM ACUCAR|SEM F|S F)\b/, 'zero'];
const SABOR: Variantes = [
  [/\bUVA\b/, 'uva'], [/\bLARANJA\b/, 'laranja'], [/\bMARACUJA\b/, 'maracuja'], [/\bCAJU\b/, 'caju'],
  [/\bPES(SEGO)?\b/, 'pessego'], [/\bMANGA\b/, 'manga'], [/\bLIMAO\b/, 'limao'], [/\bMOR(ANGO)?\b/, 'morango'],
  [/\bABACAXI\b/, 'abacaxi'], [/\bGOIABA\b/, 'goiaba'],
];
const ESPECIE = (t: string) =>
  /\b(WHISKAS|FRISKIES|GATO|GATOS|CAT|PIPICAT)\b/.test(t) ? 'gato' : 'cachorro';
const CORTES: Variantes = [
  [/\bMIOLO (DE )?ALCATRA\b|\bALCATRA\b/, 'alcatra'], [/\bPATINHO\b/, 'patinho'], [/\bCOXAO MOLE\b/, 'coxao mole'],
  [/\bCOXAO DURO\b/, 'coxao duro'], [/\bCONTRA ?FILE\b/, 'contrafile'], [/\bPICANHA\b/, 'picanha'],
  [/\bMAMINHA\b/, 'maminha'], [/\bFRALDINHA\b/, 'fraldinha'], [/\bACEM\b/, 'acem'], [/\bMUSCULO\b/, 'musculo'],
  [/\bCOSTELA\b/, 'costela'], [/\bCUPIM\b/, 'cupim'], [/\bFILE MIGNON\b/, 'file mignon'], [/\bLAGARTO\b/, 'lagarto'],
  [/\bMOIDA\b/, 'moida'],
];

const CATALOGO: Regra[] = [
  // bebidas
  { re: /\b(BEB MISTA|SKOL BEATS)\b/, categoria: 'bebida mista' },
  { re: /\bBEB LACT/, categoria: 'bebida lactea', variantes: [[/\bCHOC/, 'chocolate'], ...SABOR] },
  {
    re: /\b(ENERG\w*|BEB ENERGETICA|MONSTER|MONST|RED BULL|TNT|BURN)\b/,
    categoria: 'energetico',
    variantes: [[/\b(ZERO|ULTRA|SEM F|S F|SEM ACUCAR)\b/, 'zero']],
  },
  { re: /\bAGUA TONICA\b/, categoria: 'agua tonica', variantes: [ZERO] },
  { re: /\bAGUA SANIT/, categoria: 'agua sanitaria' },
  { re: /\bAGUA\b/, categoria: 'agua', variantes: [[/\bCOM GAS\b|\bGASEIF/, 'com gas']] },
  {
    re: /^(REFR?|REFRIG|REFRI|REFRIGERANTE)\b|\b(COCA COLA|COCA|PEPSI|FANTA|SPRITE|SCHWEPPES|SUKITA|KUAT)\b/,
    categoria: 'refrigerante',
    somar: true,
    variantes: [
      [/\b(COCA|PEPSI|COLA)\b/, 'cola'], [/\b(GUARANA|KUAT)\b|\bANT\b/, 'guarana'],
      [/\b(LARANJA|SUKITA)\b|\bFANTA\b(?!.*\bUVA\b)/, 'laranja'], [/\bUVA\b/, 'uva'],
      [/\b(SPRITE|LIMAO)\b/, 'limao'], [/\b(SCHWEPPES|CITRUS)\b/, 'citrus'], ZERO, [/\bPEPSI BLACK\b/, 'zero'],
    ],
  },
  {
    re: /\b(CERVEJA|CERV|SKOL|BRAHMA|HEINEKEN|ITAIPAVA|AMSTEL|BUDWEISER|STELLA|PETRA)\b/,
    categoria: 'cerveja',
    variantes: [[/\bDUPLO MALTE\b/, 'duplo malte'], [/\b(ZERO|SEM ALCOOL)\b/, 'sem alcool']],
  },
  { re: /\bSUCO\b/, categoria: 'suco', somar: true, variantes: [...SABOR, ZERO] },
  { re: /\bNECTAR\b/, categoria: 'nectar', variantes: SABOR },
  // laticínios e compostos que a primeira palavra confundia
  { re: /\bLEITE ?COND|\bLEITECONDENSADO\b/, categoria: 'leite condensado' },
  { re: /\bCREME (DE )?LEITE\b|\bCR LEITE\b/, categoria: 'creme de leite' },
  { re: /\bCREME DENT|\bCREMEDENTAL\b/, categoria: 'creme dental' },
  { re: /\bESC(OVA)? DENT/, categoria: 'escova dental' },
  { re: /\bFIO DENT/, categoria: 'fio dental' },
  {
    re: /\b(LEITE|LTE)\b/,
    categoria: 'leite',
    variantes: [
      [/\b(DESL\w*|ZERO LACT\w*|SEM LACT\w*|S LACT\w*)\b/, 'sem lactose'], [/\bSEMI/, 'semidesnatado'],
      [/\bDESN/, 'desnatado'], [/\b(INT|INTEGRAL)\b/, 'integral'],
    ],
  },
  { re: /\bIOG/, categoria: 'iogurte', variantes: [[/\b(MOR|MORANGO)\b/, 'morango'], [/\b(INT|NATURAL)\b/, 'natural'], ...SABOR] },
  { re: /\bREQ(UEIJAO)?\b/, categoria: 'requeijao' },
  { re: /\b(MANTEIGA|MANT)\b/, categoria: 'manteiga', variantes: [[/\bSEM SAL\b/, 'sem sal']] },
  { re: /\b(MARG|MARGARINA)\b/, categoria: 'margarina', variantes: [[/\bSEM SAL\b/, 'sem sal']] },
  { re: /\bQUEIJO\b/, categoria: 'queijo', variantes: [[/\bMUSS/, 'mussarela'], [/\bPRATO\b/, 'prato'], [/\bPARM/, 'parmesao'], [/\bMINAS\b/, 'minas']] },
  // pet (antes de carne/frango: "SACHE WHISKAS FRANGO" é sachê)
  { re: /\bRACAO\b/, categoria: (t) => `racao ${ESPECIE(t)}`, variantes: [[/\bFILHOTE\b/, 'filhote']] },
  { re: /\bSACHE\b/, categoria: (t) => `sache ${ESPECIE(t)}` },
  { re: /\bAREIA\b/, categoria: 'areia para gato' },
  { re: /\b(PETISCO|DENTASTIX|BIFINHO)\b/, categoria: (t) => `petisco ${ESPECIE(t)}` },
  // prontos e congelados
  { re: /\bLASANHA\b/, categoria: 'lasanha', variantes: [[/\bBOL/, 'bolonhesa'], [/\bFRANGO\b/, 'frango'], [/\bQUEIJO/, 'queijo']] },
  { re: /\bPIZZA\b/, categoria: 'pizza', variantes: [[/\bCALAB/, 'calabresa'], [/\bMUSS/, 'mussarela'], [/\bFRANGO\b/, 'frango'], [/\bPORT/, 'portuguesa']] },
  { re: /\bNUGGETS?\b/, categoria: 'nuggets' },
  { re: /\bHAMB(URGUER)?\b/, categoria: 'hamburguer' },
  { re: /\bBATATA (CONG|PALITO|PRE ?FRITA)/, categoria: 'batata congelada', variantes: [[/\bOND/, 'ondulada']] },
  { re: /\b(LING|LINGUICA)\b/, categoria: 'linguica', variantes: [[/\bTOSC/, 'toscana'], [/\bCALAB/, 'calabresa']] },
  // carnes
  {
    re: /\b(FRANGO|SOBRECOXA|SASSAMI)\b|^(COXA|PEITO)\b/,
    categoria: 'frango',
    variantes: [[/\bSOBRECOXA\b/, 'coxa e sobrecoxa'], [/\bPEITO\b/, 'peito'], [/\bCOXA\b/, 'coxa'], [/\bASA\b/, 'asa'], [/\bFILE\b/, 'file']],
  },
  { re: /\b(CARNE|BOV)\b|^(PATINHO|ALCATRA|MIOLO|PICANHA|MAMINHA|FRALDINHA|ACEM|MUSCULO|COSTELA|CUPIM|COXAO|CONTRA ?FILE)\b/, categoria: 'carne bovina', variantes: CORTES },
  // padaria e mercearia
  { re: /\bPAO (DE )?ALHO\b/, categoria: 'pao de alho' },
  { re: /\bPAO FRANCES\b/, categoria: 'pao frances' },
  { re: /\bPAO (HOT ?DOG|CACHORRO)/, categoria: 'pao de hot dog' },
  { re: /\bBISNAGUINHA\b/, categoria: 'bisnaguinha' },
  { re: /\bPAO (DE )?FORMA\b|\bPAO INTEGRAL\b/, categoria: 'pao de forma', variantes: [[/\bINTEGRAL\b/, 'integral']] },
  { re: /\bTORRADA\b/, categoria: 'torrada' },
  { re: /\bCROISS/, categoria: 'croissant' },
  { re: /\bBOLO\b/, categoria: 'bolo', variantes: [[/\bCHOC/, 'chocolate'], [/\bCENOURA\b/, 'cenoura'], [/\bFUBA\b/, 'fuba']] },
  {
    re: /\b(BISC|BISCOITO|BOLACHA)\b/,
    categoria: 'biscoito',
    variantes: [
      [/\bMAIZENA\b/, 'maizena'], [/\bCREAM ?CRACK/, 'cream cracker'], [/\bAGUA (E )?SAL\b/, 'agua e sal'],
      [/\b(OREO|TRAKINAS|PASSATEMPO|NEGRESCO|RECH\w*)\b/, 'recheado'], [/\bWAFER\b/, 'wafer'],
    ],
  },
  { re: /\b(MAC INST|MIOJO|LAMEN)\b|\bMAC\b.*\bNISSIN\b/, categoria: 'macarrao instantaneo' },
  {
    re: /\b(MAC|MACARRAO)\b/,
    categoria: 'macarrao',
    variantes: [[/\bESP(AG\w*)?\b/, 'espaguete'], [/\b(PARAFUSO|FUSILLI)\b/, 'parafuso'], [/\bPENNE\b/, 'penne'], [/\bNINHO\b/, 'ninho']],
  },
  { re: /\b(ARROZ|ARR)\b/, categoria: 'arroz', variantes: [[/\bPARBOIL/, 'parboilizado'], [/\b(INT|INTEGRAL)\b/, 'integral'], [/\bARBORIO\b/, 'arborio']] },
  { re: /\b(FEIJ|FEIJAO)\b/, categoria: 'feijao', variantes: [[/\bCARIOCA\b/, 'carioca'], [/\bPRETO\b/, 'preto'], [/\bFRADINHO\b/, 'fradinho']] },
  {
    re: /\b(ACUC|ACUCAR|ACUCARREFINADO)\b/,
    categoria: 'acucar',
    variantes: [[/\bCRIST/, 'cristal'], [/\bREFIN|ACUCARREFINADO/, 'refinado'], [/\bMASCAVO\b/, 'mascavo'], [/\bDEMERARA\b/, 'demerara']],
  },
  { re: /\bSARDINHA\b/, categoria: 'sardinha' },
  { re: /\bATUM\b/, categoria: 'atum', variantes: [[/\bRAL/, 'ralado'], [/\bSOLIDO\b/, 'solido']] },
  { re: /\bAZEITONA\b/, categoria: 'azeitona', variantes: [[/\bSEM CAR/, 'sem caroco']] },
  { re: /\bAZEITE\b/, categoria: 'azeite', variantes: [[/\bEV\b|EXTRA ?VIRGEM/, 'extra virgem']] },
  { re: /\bOLEO\b/, categoria: 'oleo', variantes: [[/\b(SOJA|SOYA)\b/, 'soja'], [/\bMILHO\b/, 'milho'], [/\bGIRASSOL\b/, 'girassol'], [/\bCANOLA\b/, 'canola']] },
  { re: /\bVINAGRE\b/, categoria: 'vinagre', variantes: [[/\bALCOOL\b/, 'alcool'], [/\bMACA\b/, 'maca'], [/\bVINHO\b/, 'vinho']] },
  { re: /\bMOLHO TOM|\bEXTRATO TOM/, categoria: 'molho de tomate' },
  { re: /\bSHOYU\b/, categoria: 'shoyu' },
  { re: /\bMILHO\b/, categoria: 'milho verde' },
  { re: /\bERVILHA\b/, categoria: 'ervilha' },
  { re: /\bPALMITO\b/, categoria: 'palmito' },
  { re: /\b(KETCHUP|CATCHUP)\b/, categoria: 'ketchup' },
  { re: /\bMOSTARDA\b/, categoria: 'mostarda' },
  { re: /\bMAIONESE\b/, categoria: 'maionese' },
  {
    re: /\b(CAFE|CAF|NESCAFE)\b/,
    categoria: (t) => (/\b(NESCAFE|SOLUVEL)\b/.test(t) ? 'cafe soluvel' : 'cafe'),
    variantes: [[/\bEXTRA ?F\w*\b|\bEXTRA\b/, 'extraforte'], [/\bINTENSO\b/, 'intenso'], [/\bTRAD\w*\b/, 'tradicional'], [/\bGOURMET\b/, 'gourmet']],
  },
  { re: /\bWHEY\b/, categoria: 'whey protein' },
  // doces
  { re: /\bBOMBOM\b/, categoria: 'bombom' },
  { re: /\bBALA\b/, categoria: 'bala' },
  { re: /\b(CHOC|CHOCOLATE|KIT KAT|SNICKERS)\b/, categoria: 'chocolate', variantes: [[/\bBRANCO\b/, 'branco'], [/\b(AMARGO|70)\b/, 'amargo']] },
  { re: /\bPAST\b|\bPASTILHA/, categoria: 'pastilha' },
  // higiene
  { re: /\bPROT(ETOR)? SOL/, categoria: 'protetor solar' },
  { re: /\bSHAMP/, categoria: 'shampoo' },
  { re: /^COND\b|\bCONDICIONADOR\b/, categoria: 'condicionador' },
  { re: /\bSABONETE\b/, categoria: 'sabonete', variantes: [[/\bLIQ/, 'liquido']] },
  { re: /\b(DESOD|DESODORANTE)\b/, categoria: 'desodorante', variantes: [[/\b(MEN|MASC\w*)\b/, 'masculino'], [/\b(WOMEN|FEM\w*)\b/, 'feminino']] },
  { re: /\bPAPELHIGIENICO\b|\bPAP(EL)? HIG/, categoria: 'papel higienico' },
  { re: /\bPAP(EL)? TOALHA\b/, categoria: 'papel toalha' },
  { re: /\bABS INT\b|\bABS\b.*\bINT\b/, categoria: 'absorvente interno' },
  { re: /\b(ABS|ABSORVENTE)\b/, categoria: 'absorvente', variantes: [[/\bNOT/, 'noturno']] },
  { re: /\bFRALDA\b/, categoria: 'fralda', variantes: [[/\bXXG\b/, 'xxg'], [/\bXG\b/, 'xg'], [/\bG\b/, 'g'], [/\bM\b/, 'm'], [/\bP\b/, 'p'], [/\bRN\b/, 'rn']] },
  { re: /\bHASTES\b|\bCOTONETE\b/, categoria: 'hastes flexiveis' },
  { re: /\bALGODAO\b/, categoria: 'algodao' },
  { re: /\bCURATIVO\b|\bBAND AID\b/, categoria: 'curativo' },
  // limpeza
  { re: /\bSABAO\b|\bLAVA ROUPAS?\b/, categoria: 'sabao', variantes: [[/\bLIQ/, 'liquido'], [/\bPO\b/, 'po'], [/\bBARRA\b/, 'barra']] },
  { re: /\b(AMAC|AMACIANTE)\b/, categoria: 'amaciante' },
  { re: /\b(DET|DETERGENTE)\b/, categoria: 'detergente' },
  { re: /\bDESINF/, categoria: 'desinfetante' },
  { re: /\b(LIMP|LIMPADOR)\b/, categoria: 'limpador', variantes: [[/\bDESENG/, 'desengordurante'], [/\bCREMOSO\b/, 'cremoso'], [/\bMULTIUSO\b/, 'multiuso']] },
  { re: /\bESPONJA\b/, categoria: 'esponja' },
  { re: /\bSACO (DE )?LIXO\b/, categoria: 'saco de lixo' },
  // farmácia: o nome do remédio é o produto; a dose, a variante
  {
    re: /\b(DIPIRONA|PARACETAMOL|IBUPROFENO|OMEPRAZOL|DORFLEX|NEOSALDINA|CENTRUM|LORATADINA|DICLOFENACO|AMOXICILINA|BUSCOPAN|TYLENOL|ENGOV)\b/,
    categoria: (t) => /\b(DIPIRONA|PARACETAMOL|IBUPROFENO|OMEPRAZOL|DORFLEX|NEOSALDINA|CENTRUM|LORATADINA|DICLOFENACO|AMOXICILINA|BUSCOPAN|TYLENOL|ENGOV)\b/.exec(t)![1].toLowerCase(),
  },
  { re: /\bVIT(AMINA)? C\b/, categoria: 'vitamina c' },
  { re: /\bSAL\b/, categoria: 'sal', variantes: [[/\bGROSSO\b/, 'grosso'], [/\bREFIN/, 'refinado']] },
];

function doCatalogo(t: string): { categoria: string; variante: string | null } | null {
  // Vence a regra que casa MAIS CEDO no nome — no cupom, o tipo do produto
  // vem primeiro: "CHOC HERSHEYS AO LEITE" é chocolate, "BISC MARILAN AGUA
  // SAL" é biscoito. Empate: a que vem antes na lista (a mais específica).
  let r: Regra | null = null;
  let onde = Infinity;
  for (const regra of CATALOGO) {
    const m = regra.re.exec(t);
    if (m && m.index < onde) {
      r = regra;
      onde = m.index;
    }
  }
  if (r) {
    const categoria = typeof r.categoria === 'function' ? r.categoria(t) : r.categoria;
    const achadas = (r.variantes ?? []).filter(([re]) => re.test(t)).map(([, v]) => v);
    const unicas = [...new Set(achadas)];
    const variante = r.somar ? unicas.join(' ') || null : unicas[0] ?? null;
    return { categoria, variante };
  }
  return null;
}

/**
 * O cupom escreve do jeito que cabe: "BEB.ENERGETICA MONST", "S/GAS",
 * "LT350", "C8", "20CPR". Aqui vira texto que as regras leem.
 */
function preparar(descricao: string): { texto: string; dose: string | null } {
  let t = normalizar(descricao)
    .replace(/([A-Z])\.(?=[A-Z])/g, '$1 ') // "BEB.ENERGETICA" → "BEB ENERGETICA"
    .replace(/\.(\s|$)/g, '$1')
    .replace(/\bS\/\s?/g, 'SEM ')
    .replace(/\bC\/\s?/g, 'COM ')
    .replace(/\+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Lata: "LT350", "LT 269" → 350ML.
  t = t.replace(/\bLT\s?(\d{3})\b/g, '$1ML');
  // Remédio: a dose ("500MG", "1G") é variante; o tamanho é a caixa ("20CPR").
  let dose: string | null = null;
  if (/\d+\s*(CPR|CP|COMP|CAPS|CAP|DRG)\b/.test(t)) {
    const d = t.match(/\b(\d+(?:[.,]\d+)?)\s*(MG|MCG|G)\b/);
    if (d) {
      dose = `${d[1].replace(',', '.')}${d[2].toLowerCase()}`;
      t = t.replace(d[0], ' ');
    }
    t = t.replace(/\b(\d+)\s*(CPR|CP|COMP|CAPS|CAP|DRG)\b/, '$1UN');
  }
  // Caixa com N: "ABS INT MEDIO C8", "HASTES MILI C 150".
  t = t.replace(/\bC\s?(\d+)$/, '$1UN');
  return { texto: t.replace(/\s+/g, ' ').trim(), dose };
}

/**
 * `unidadeDaNota`: o "UN: KG" da nota. Item vendido por peso ("CARNE BOV
 * ALCATRA", "PAO FRANCES KG") não tem tamanho no nome — o valor unitário já é
 * o preço do quilo.
 */
export function entenderProduto(descricao: string, unidadeDaNota?: string | null): Produto {
  const { texto: preparado, dose } = preparar(descricao);
  const bruto = juntarPares(preparado);

  // A marca é a que aparece PRIMEIRO na descrição, e entre as que começam no
  // mesmo ponto vence a mais longa (pra "COCA COLA" ganhar de "COCA").
  //
  // Só o "mais longo" errava: em "DET YPE 500ML CLEAR" escolhia CLEAR (que é
  // marca de xampu) em vez de YPÊ. No cupom a marca vem logo depois do tipo do
  // produto, então a posição é o sinal mais confiável que existe aqui.
  let marca: string | null = null;
  let posicaoDaMarca = Infinity;
  for (const m of MARCAS) {
    const achou = new RegExp(`(^|\\s)${m}(\\s|$)`).exec(bruto);
    if (!achou) continue;
    if (achou.index < posicaoDaMarca || (achou.index === posicaoDaMarca && m.length > marca!.length)) {
      marca = m;
      posicaoDaMarca = achou.index;
    }
  }

  const semMarca = marca ? bruto.replace(new RegExp(`(^|\\s)${marca}(\\s|$)`), ' ') : bruto;

  let tam = extrairTamanho(semMarca);
  // Vendido por peso: "KG" solto no nome, ou a nota diz KG.
  if (!tam && (/\bKG\b/.test(semMarca) || /^KG$/i.test(unidadeDaNota ?? ''))) {
    tam = { valor: 1, unidade: 'KG', resto: semMarca.replace(/\bKG\b/, ' ') };
  }
  const semTamanho = tam ? tam.resto : semMarca;

  // Expande abreviação palavra a palavra. A primeira posição tem tabela
  // própria: "REF" abrindo a descrição é refrigerante, no meio é refinado.
  const cruas = semTamanho.split(/\s+/).filter((p) => p.length > 1 && !/^\d+$/.test(p));
  const palavras = cruas.map((p, i) =>
    COMPOSTAS[p] ??
    (i === 0 ? ABREVIACOES[p] : (ABREVIACOES_NAO_INICIAIS[p] ?? ABREVIACOES[p])) ??
    p.toLowerCase(),
  );
  const expandida = cruas.map(
    (p, i) => p in COMPOSTAS || (i === 0 ? p in ABREVIACOES : p in ABREVIACOES_NAO_INICIAIS || p in ABREVIACOES),
  );

  const variante = VARIANTES.find((v) => palavras.join(' ').includes(v)) ?? null;
  const indices = palavras.map((_, i) => i).filter((i) => palavras[i] !== variante);
  const categoria = indices.length ? palavras[indices[0]] : null;

  // A segunda palavra entra na chave SÓ quando a primeira continua sendo uma
  // sigla que eu não sei ler.
  //
  // Ela existe por causa de "CR LEITE", "CR RIC IPA" e "CR D ORAL": creme de
  // leite, ricota e creme DENTAL viravam todos "cr" e comparavam preço entre
  // si. Mas aplicá-la sempre criava o problema oposto — "REQ ITAMBE" e "REQ
  // DANONE" deixavam de ser o mesmo requeijão, porque a marca desconhecida
  // ocupava o lugar do qualificador. Quando eu SEI que "REQ" é requeijão, a
  // primeira palavra já identifica o produto e a segunda só atrapalha.
  const categoriaConhecida = indices.length ? expandida[indices[0]] : false;
  const precisaDesempate = !categoriaConhecida && (categoria?.length ?? 0) <= 4;
  const qualificador = precisaDesempate && indices.length > 1 ? palavras[indices[1]] : null;

  // "COCA ORIGINAL 2,5L" não tem a palavra refrigerante em lugar nenhum; quem
  // diz o que é o produto é a marca. Só vale quando a categoria encontrada não
  // é conhecida, pra não atropelar uma descrição que já se explica.
  const daMarca = marca ? CATEGORIA_POR_MARCA[marca] : undefined;
  const categoriaFinal = !categoriaConhecida && daMarca ? daMarca : categoria;
  const qualificadorFinal = !categoriaConhecida && daMarca ? (categoria ?? null) : qualificador;

  const base = tam ? paraBase(tam.valor, tam.unidade) : null;

  // O catálogo, quando reconhece, manda: categoria e variante certas.
  const doCat = doCatalogo(bruto);
  if (doCat) {
    const variante = [doCat.variante, dose].filter(Boolean).join(' ') || null;
    return {
      descricaoOriginal: descricao,
      categoria: doCat.categoria,
      marca: marca ? marca.toLowerCase() : null,
      variante,
      qualificador: null,
      tamanho: tam ? { valor: tam.valor, unidade: tam.unidade.toLowerCase() } : null,
      quantidadeBase: base ? base.qtd : null,
      unidadeBase: base ? base.base : null,
      cluster: [doCat.categoria, '', variante ?? '', base?.base ?? ''].join('|'),
      reconhecido: true,
    };
  }

  // A chave ignora a MARCA (é o que queremos comparar) e também o TAMANHO.
  //
  // Tamanho fora de propósito: quem normaliza tamanho é o preço por litro/quilo.
  // Se 200ml e 1L caíssem em grupos diferentes, eu nunca flagraria que a
  // embalagem pequena sai 50% mais cara — que é justamente o insight que vale.
  // A unidade base FICA, pra não comparar litro com quilo.
  // Posições FIXAS, com fatia vazia quando não há variante. Colapsar as vazias
  // fazia a unidade escorregar pro lugar da variante ("refrigerante|L" lido
  // como variante "L") e abria a porta pra dois produtos diferentes gerarem a
  // mesma chave.
  const cluster = categoriaFinal
    ? [categoriaFinal, qualificadorFinal ?? '', variante ?? '', base?.base ?? ''].join('|')
    : null;

  return {
    descricaoOriginal: descricao,
    categoria: categoriaFinal,
    marca: marca ? marca.toLowerCase() : null,
    variante,
    qualificador: qualificadorFinal,
    tamanho: tam ? { valor: tam.valor, unidade: tam.unidade.toLowerCase() } : null,
    quantidadeBase: base ? base.qtd : null,
    unidadeBase: base ? base.base : null,
    cluster,
    reconhecido: !!categoriaFinal && (categoriaConhecida || !!daMarca),
  };
}

/** Preço por litro/quilo — o número que torna tamanhos diferentes comparáveis. */
export function precoPorBase(p: Produto, valorUnitario: number): number | null {
  if (!p.quantidadeBase || p.quantidadeBase <= 0) return null;
  return valorUnitario / p.quantidadeBase;
}

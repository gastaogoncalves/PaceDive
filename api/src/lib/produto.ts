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

export function entenderProduto(descricao: string): Produto {
  const bruto = juntarPares(normalizar(descricao));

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

  const tam = extrairTamanho(semMarca);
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
  };
}

/** Preço por litro/quilo — o número que torna tamanhos diferentes comparáveis. */
export function precoPorBase(p: Produto, valorUnitario: number): number | null {
  if (!p.quantidadeBase || p.quantidadeBase <= 0) return null;
  return valorUnitario / p.quantidadeBase;
}

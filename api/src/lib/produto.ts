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
  REF: 'refrigerante', REFRIG: 'refrigerante', REFRI: 'refrigerante',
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
};

// Marcas comuns de supermercado. A lista não precisa ser completa: marca que
// eu não conheço fica como parte da descrição e o agrupamento só fica mais
// específico, nunca errado.
const MARCAS = [
  'ITALAC', 'JUSSARA', 'PIRACANJUBA', 'PARMALAT', 'ELEGE', 'TIROL', 'BATAVO',
  'NESTLE', 'DANONE', 'VIGOR', 'TIROLEZ', 'PRESIDENT', 'POLENGHI', 'SADIA',
  'PERDIGAO', 'SEARA', 'AURORA', 'FRIBOI', 'SWIFT', 'COPACOL',
  'COCA COLA', 'COCA', 'PEPSI', 'SPRITE', 'FANTA', 'GUARANA', 'ANTARCTICA',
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
];

const normalizar = (s: string) =>
  s.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

/** Acha o tamanho: 350ML, 1L, 2,5KG, 500G, 12UN. */
function extrairTamanho(texto: string): { valor: number; unidade: string; resto: string } | null {
  const m = texto.match(/\b(\d+(?:[.,]\d+)?)\s*(ML|L|LT|G|GR|KG|UN|UND|PC|CX)\b/i);
  if (!m) return null;
  const valor = parseFloat(m[1].replace(',', '.'));
  if (!Number.isFinite(valor) || valor <= 0) return null;

  const bruta = m[2].toUpperCase();
  const unidade = bruta === 'LT' ? 'L' : bruta === 'GR' ? 'G' : bruta === 'UND' ? 'UN' : bruta;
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
  const bruto = normalizar(descricao);

  // marca: casa o termo MAIS LONGO, pra "COCA COLA" ganhar de "COCA"
  let marca: string | null = null;
  for (const m of [...MARCAS].sort((a, b) => b.length - a.length)) {
    if (new RegExp(`(^|\\s)${m}(\\s|$)`).test(bruto)) { marca = m; break; }
  }

  const semMarca = marca ? bruto.replace(new RegExp(`(^|\\s)${marca}(\\s|$)`), ' ') : bruto;

  const tam = extrairTamanho(semMarca);
  const semTamanho = tam ? tam.resto : semMarca;

  // expande abreviação palavra a palavra
  const palavras = semTamanho
    .split(/\s+/)
    .map((p) => ABREVIACOES[p] ?? p.toLowerCase())
    .filter((p) => p.length > 1 && !/^\d+$/.test(p));

  const variante = VARIANTES.find((v) => palavras.join(' ').includes(v)) ?? null;
  const descritivas = palavras.filter((p) => p !== variante);
  const categoria = descritivas[0] ?? null;

  // A SEGUNDA palavra entra na chave. Só a primeira era grosseira demais:
  // "CR LEITE", "CR RIC IPA" e "CR D ORAL" viravam todos "cr" — creme de
  // leite, ricota e creme DENTAL no mesmo grupo, comparando preço entre eles.
  // Com duas palavras eles se separam. O custo é perder alguma comparação
  // legítima; é o lado certo pra errar, porque comparação que falta ninguém vê
  // e comparação errada aparece na tela como se fosse informação.
  const qualificador = descritivas[1] ?? null;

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
  const cluster = categoria
    ? [categoria, qualificador ?? '', variante ?? '', base?.base ?? ''].join('|')
    : null;

  return {
    descricaoOriginal: descricao,
    categoria,
    marca: marca ? marca.toLowerCase() : null,
    variante,
    qualificador,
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

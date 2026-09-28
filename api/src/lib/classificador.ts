// Classificador de lançamentos de cartão.
//
// Sobre "usar IA": pra essa etapa ela é o instrumento errado na maior parte dos
// casos. Nome de estabelecimento é sinal fortíssimo e repetitivo — "IFOOD *"
// é alimentação em 100% das vezes. Regra determinística acerta isso de graça,
// em microssegundos, offline e com resultado reproduzível. A IA entra só no
// resíduo: o que aqui sai como `null`, que é onde ela realmente ajuda.
//
// Os nomes seguem o padrão de maquininha: caixa alta, sem acento, com sufixo
// de cidade/estado e prefixos de adquirente (PAG*, MP*, PICPAY*).

export type Categoria =
  | 'alimentacao'
  | 'mercado'
  | 'transporte'
  | 'saude'
  | 'educacao'
  | 'assinatura'
  | 'lazer'
  | 'casa'
  | 'vestuario'
  | 'academia'
  | 'servicos';

export const CATEGORIA_LABEL: Record<Categoria, string> = {
  alimentacao: 'Alimentação',
  mercado: 'Mercado',
  transporte: 'Transporte',
  saude: 'Saúde',
  educacao: 'Educação',
  assinatura: 'Assinaturas',
  lazer: 'Lazer',
  casa: 'Casa',
  vestuario: 'Vestuário',
  academia: 'Academia',
  servicos: 'Serviços',
};

// A ordem das regras NÃO importa: vence o termo mais longo que casar. Assim
// "MERCADO LIVRE" (serviços) ganha de "MERCADO" (mercado) sozinho, sem depender
// de eu lembrar de ordenar a lista na mão toda vez que acrescentar um nome.
const REGRAS: { categoria: Categoria; termos: string[] }[] = [
  {
    categoria: 'mercado',
    termos: [
      'PAO DE ACUCAR', 'CARREFOUR', 'EXTRA', 'ASSAI', 'ATACADAO', 'SENDAS',
      'BIG BOMPRECO', 'MERCADO', 'SUPERMERCADO', 'HORTIFRUTI', 'ZONA SUL',
      'DIA SUPERMERCADO', 'SAM S CLUB', 'SAMS CLUB', 'MAKRO', 'TENDA ATACADO',
      'MAMBO', 'ST MARCHE', 'OBA HORTIFRUTI', 'ENXUTO', 'SONDA', 'COOP',
    ],
  },
  {
    categoria: 'alimentacao',
    termos: [
      'IFOOD', 'RAPPI', 'UBER EATS', 'AIQFOME', 'JAMES DELIVERY',
      'MC DONALDS', 'MCDONALDS', 'BURGER KING', 'BK ', 'SUBWAY', 'HABIBS',
      'BOBS', 'GIRAFFAS', 'OUTBACK', 'STARBUCKS', 'CACAU SHOW', 'KOPENHAGEN',
      'PADARIA', 'PANIFICADORA', 'CAFETERIA', 'CAFE ', 'RESTAURANTE',
      'PIZZARIA', 'LANCHONETE', 'HAMBURG', 'SUSHI', 'TEMAKI', 'ACAI',
      'CHINA IN BOX', 'DOMINOS', 'SPOLETO', 'DIVINO FOGAO', 'MADERO',
    ],
  },
  {
    categoria: 'transporte',
    termos: [
      'UBER', '99APP', '99 APP', '99POP', 'CABIFY', 'INDRIVE',
      'POSTO', 'IPIRANGA', 'SHELL', 'BR MANIA', 'PETROBRAS', 'ALE COMBUSTIVEL',
      'ESTACIONAMENTO', 'ESTAPAR', 'AUTOPASS', 'SEM PARAR', 'CONECTCAR',
      'VELOE', 'METRO ', 'CPTM', 'BILHETE UNICO', 'PEDAGIO', 'LOCALIZA',
      'MOVIDA', 'UNIDAS', 'PASSAGEM', 'LATAM', 'GOL LINHAS', 'AZUL LINHAS',
      'SUHAI', 'SEGURO AUTO',
    ],
  },
  {
    categoria: 'saude',
    termos: [
      'DROGARIA', 'DROGASIL', 'DROGA RAIA', 'RAIA', 'PACHECO', 'PAGUE MENOS',
      'FARMACIA', 'PANVEL', 'NISSEI', 'ULTRAFARMA', 'HOSPITAL', 'CLINICA',
      'LABORATORIO', 'FLEURY', 'DELBONI', 'SABIN', 'DASA', 'UNIMED',
      'AMIL', 'BRADESCO SAUDE', 'SULAMERICA', 'DENTAL', 'ODONTO',
      'PSICOL', 'TERAPIA', 'OTICA', 'CHILLI BEANS',
    ],
  },
  {
    categoria: 'academia',
    termos: [
      'WELLHUB', 'GYMPASS', 'SMART FIT', 'SMARTFIT', 'BLUEFIT', 'BIO RITMO',
      'BODYTECH', 'SELFIT', 'PANOBIANCO', 'ACADEMIA', 'CROSSFIT',
      'GROWTH SUPPLEMENTS', 'INTEGRALMEDICA', 'MAX TITANIUM', 'PROBIOTICA',
    ],
  },
  {
    categoria: 'assinatura',
    termos: [
      'NETFLIX', 'SPOTIFY', 'AMAZON PRIME', 'PRIME VIDEO', 'DISNEY',
      'HBO MAX', 'MAX ', 'PARAMOUNT', 'GLOBOPLAY', 'DEEZER', 'YOUTUBE',
      'APPLE COM BILL', 'APPLE.COM', 'GOOGLE ONE', 'GOOGLE STORAGE',
      'MICROSOFT', 'ADOBE', 'CANVA', 'NOTION', 'DROPBOX', 'ICLOUD',
      'ANTHROPIC', 'CLAUDE', 'OPENAI', 'CHATGPT', 'GITHUB', 'VERCEL',
      'CURSOR', 'FIGMA', 'CRUNCHYROLL', 'KINDLE', 'AUDIBLE',
    ],
  },
  {
    categoria: 'educacao',
    termos: [
      'UDEMY', 'COURSERA', 'ALURA', 'ROCKETSEAT', 'HOTMART', 'KIWIFY',
      'FACULDADE', 'UNIVERSIDADE', 'FATEC', 'UNINOVE', 'ESTACIO', 'ANHANGUERA',
      'LIVRARIA', 'SARAIVA', 'CULTURA', 'AMAZON BOOKS', 'DUOLINGO',
    ],
  },
  {
    categoria: 'lazer',
    termos: [
      'CINEMARK', 'CINEPOLIS', 'UCI CINEMAS', 'INGRESSO COM', 'SYMPLA',
      'EVENTIM', 'TICKET360', 'STEAM', 'PLAYSTATION', 'XBOX', 'NINTENDO',
      'EPIC GAMES', 'RIOT', 'BLIZZARD', 'BAR ', 'CHOPERIA', 'BOTECO',
      'BALADA', 'CLUBE', 'PARQUE',
    ],
  },
  {
    categoria: 'casa',
    termos: [
      'LEROY MERLIN', 'TELHANORTE', 'C C CASA', 'CASA E CONSTRUCAO',
      'MADEIRA MADEIRA', 'MOBLY', 'TOK STOK', 'ETNA', 'CAMICADO',
      'IKEA', 'ELETRICA', 'MATERIAIS DE CONSTRUCAO', 'ENEL', 'CPFL',
      'COMGAS', 'SABESP', 'VIVO FIBRA', 'CLARO NET', 'NET SERVICOS', 'TIM ',
      'OI FIBRA', 'CONDOMINIO', 'ALUGUEL',
    ],
  },
  {
    categoria: 'vestuario',
    termos: [
      'RENNER', 'C A MODAS', 'RIACHUELO', 'ZARA', 'HERING', 'MARISA',
      'NIKE', 'ADIDAS', 'CENTAURO', 'DECATHLON', 'NETSHOES', 'DAFITI',
      'PUMA', 'OLYMPIKUS', 'MIZUNO', 'INSIDER', 'CALVIN KLEIN', 'LEVIS',
    ],
  },
  {
    categoria: 'servicos',
    termos: [
      'MERCADO LIVRE', 'MERCADOLIVRE', 'SHOPEE', 'ALIEXPRESS', 'AMAZON',
      'MAGAZINE LUIZA', 'MAGALU', 'AMERICANAS', 'SHEIN', 'CORREIOS',
      'LOGGI', 'CARTORIO', 'DETRAN', 'PREFEITURA',
    ],
  },
];

/** Tira acento, prefixo de adquirente e sufixo de cidade/UF. */
export function normalizar(bruto: string): string {
  return bruto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/^(PAG\*|MP\*|PICPAY\*|IFD\*|EC\s*\*|PAGSEGURO\s*\*)\s*/i, '')
    // Só corta a cidade quando vem separada por hífen ou por 2+ espaços (é
    // como o PDF alinha a coluna). Sem essa âncora o [A-Z\s]+ fica guloso e
    // engole o próprio nome: "IFOOD  SAO PAULO/SP" virava string vazia.
    .replace(/(?:\s*-\s*|\s{2,})[A-Z][A-Z\s]*\/[A-Z]{2}\s*$/, '')
    .replace(/\s+[A-Z]{2}$/, (m) => (/(SP|RJ|MG|RS|PR|SC|BA|PE|CE|DF|GO|ES|PA|MA|PB|RN|AL|PI|MT|MS|SE|RO|TO|AC|AP|RR|AM)/.test(m) ? '' : m))
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export interface Classificacao {
  categoria: Categoria | null;
  confianca: 'alta' | 'nenhuma';
  termo?: string;
}

/**
 * Classifica pelo nome do estabelecimento.
 * `null` = não sei — e aí sim vale mandar pra IA, ou perguntar pra você.
 */
export function classificar(estabelecimento: string): Classificacao {
  const nome = normalizar(estabelecimento);

  let melhor: { categoria: Categoria; termo: string } | null = null;
  for (const regra of REGRAS) {
    for (const termo of regra.termos) {
      if (nome.includes(termo) && (!melhor || termo.length > melhor.termo.length)) {
        melhor = { categoria: regra.categoria, termo };
      }
    }
  }

  return melhor
    ? { categoria: melhor.categoria, confianca: 'alta', termo: melhor.termo }
    : { categoria: null, confianca: 'nenhuma' };
}

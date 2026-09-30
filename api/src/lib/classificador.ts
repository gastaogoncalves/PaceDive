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
      // o que se fala, não só o nome da loja
      'FEIRA', 'SACOLAO', 'COMPRAS DO MES', 'COMPRAS DO MERCADO', 'ACOUGUE', 'QUITANDA',
      'ARROZ', 'FEIJAO', 'CARNE', 'LEITE', 'OVOS', 'FRUTAS', 'VERDURAS', 'LEGUMES',
    ],
  },
  {
    categoria: 'alimentacao',
    termos: [
      'IFOOD', 'RAPPI', 'UBER EATS', 'AIQFOME', 'JAMES DELIVERY',
      'MC DONALDS', 'MCDONALDS', 'BURGER KING', 'BK', 'SUBWAY', 'HABIBS',
      'BOBS', 'GIRAFFAS', 'OUTBACK', 'STARBUCKS', 'CACAU SHOW', 'KOPENHAGEN',
      'PADARIA', 'PANIFICADORA', 'CAFETERIA', 'CAFE', 'RESTAURANTE',
      'PIZZARIA', 'LANCHONETE', 'HAMBURG', 'SUSHI', 'TEMAKI', 'ACAI',
      'CHINA IN BOX', 'DOMINOS', 'SPOLETO', 'DIVINO FOGAO', 'MADERO',
      'MCDONALD', 'PIZZA', 'LANCHE', 'ALMOCO', 'JANTAR', 'JANTA', 'HAMBURGUER', 'HAMBURGER',
      'DELIVERY', 'MARMITA', 'SORVETE', 'SALGADO', 'PASTEL', 'CAFE DA MANHA', 'LANCHINHO',
    ],
  },
  {
    categoria: 'transporte',
    termos: [
      'UBER', '99APP', '99 APP', '99POP', 'CABIFY', 'INDRIVE',
      'POSTO', 'IPIRANGA', 'SHELL', 'BR MANIA', 'PETROBRAS', 'ALE COMBUSTIVEL',
      'ESTACIONAMENTO', 'ESTAPAR', 'AUTOPASS', 'SEM PARAR', 'CONECTCAR',
      'VELOE', 'METRO', 'CPTM', 'BILHETE UNICO', 'PEDAGIO', 'LOCALIZA',
      'MOVIDA', 'UNIDAS', 'PASSAGEM', 'LATAM', 'GOL LINHAS', 'AZUL LINHAS',
      'SUHAI', 'SEGURO AUTO', 'SEGURO DO CARRO', 'SEGURO DA MOTO',
      '99', '99 TAXI', 'TAXI', 'GASOLINA', 'COMBUSTIVEL', 'ETANOL', 'ALCOOL', 'DIESEL',
      'ONIBUS', 'METRO', 'TREM', 'OLEO DO CARRO', 'TROCA DE OLEO', 'IPVA', 'LAVA RAPIDO',
      'OFICINA', 'MECANICO', 'PNEU', 'CAPACETE',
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
      'DENTISTA', 'CONSULTORIO', 'CONSULTA', 'EXAME', 'REMEDIO', 'MEDICAMENTO', 'MEDICO',
      'PLANO DE SAUDE', 'VACINA', 'FISIOTERAPIA',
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
      'HBO MAX', 'MAX', 'PARAMOUNT', 'GLOBOPLAY', 'DEEZER', 'YOUTUBE',
      'APPLE COM BILL', 'APPLE.COM', 'GOOGLE ONE', 'GOOGLE STORAGE',
      'MICROSOFT', 'ADOBE', 'CANVA', 'NOTION', 'DROPBOX', 'ICLOUD',
      'ANTHROPIC', 'CLAUDE', 'OPENAI', 'CHATGPT', 'GITHUB', 'VERCEL',
      'CURSOR', 'FIGMA', 'CRUNCHYROLL', 'KINDLE', 'AUDIBLE',
      'YOUTUBE PREMIUM', 'GOOGLE PLAY',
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
      'EPIC GAMES', 'RIOT', 'BLIZZARD', 'BAR', 'CHOPERIA', 'BOTECO',
      'BALADA', 'CLUBE', 'PARQUE',
    ],
  },
  {
    categoria: 'casa',
    termos: [
      'LEROY MERLIN', 'TELHANORTE', 'C C CASA', 'CASA E CONSTRUCAO',
      'MADEIRA MADEIRA', 'MOBLY', 'TOK STOK', 'ETNA', 'CAMICADO',
      'IKEA', 'ELETRICA', 'MATERIAIS DE CONSTRUCAO', 'ENEL', 'CPFL',
      'COMGAS', 'SABESP', 'VIVO FIBRA', 'CLARO NET', 'NET SERVICOS', 'TIM',
      'OI FIBRA', 'CONDOMINIO', 'ALUGUEL',
      'INTERNET', 'ENERGIA', 'LUZ', 'CONTA DE LUZ', 'CONTA DE AGUA', 'CONTA DE ENERGIA', 'CONTA DE GAS',
      'AGUA E ESGOTO', '=AGUA', 'GAS', 'IPTU', 'DIARISTA', 'FAXINA',
    ],
  },
  {
    categoria: 'vestuario',
    termos: [
      'RENNER', 'C A MODAS', 'RIACHUELO', 'ZARA', 'HERING', 'MARISA',
      'NIKE', 'ADIDAS', 'CENTAURO', 'DECATHLON', 'NETSHOES', 'DAFITI',
      'PUMA', 'OLYMPIKUS', 'MIZUNO', 'INSIDER', 'CALVIN KLEIN', 'LEVIS',
      'TENIS', 'SAPATO', 'CAMISETA', 'CAMISA', 'CALCA', 'BERMUDA', 'ROUPA', 'BLUSA', 'JAQUETA',
      'MOLETOM', 'VESTIDO', 'SAIA', 'SHORT', 'MEIA', 'CUECA', 'CHINELO', 'BONE',
    ],
  },
  {
    categoria: 'servicos',
    termos: [
      'MERCADO LIVRE', 'MERCADOLIVRE', 'SHOPEE', 'ALIEXPRESS', 'AMAZON',
      'MAGAZINE LUIZA', 'MAGALU', 'AMERICANAS', 'SHEIN', 'CORREIOS',
      'LOGGI', 'CARTORIO', 'DETRAN', 'PREFEITURA',
      'MERCADO PAGO', 'APPLE STORE', 'CONSERTO',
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
// Termo curto (até 5 letras: "BAR", "GAS", "LUZ", "UBER") só vale como
// palavra inteira — senão "GAS" pegava "GASTO" e "BAR" pegava "BARBEARIA".
// Termo longo vale como começo de palavra ("PADARIA" em "PADARIASAOJORGE",
// "HAMBURG" em "HAMBURGUERIA"). "=TERMO" só vale sendo o nome inteiro ("Água"
// é conta de água; "Água de coco" não).
function casa(nome: string, termo: string): boolean {
  if (termo.startsWith('=')) return nome === termo.slice(1);
  const i = nome.indexOf(termo);
  if (i < 0) return false;
  const antes = (k: number) => k === 0 || !/[A-Z0-9]/.test(nome[k - 1]);
  const curto = termo.replace(/\s/g, '').length <= 5;
  for (let k = i; k >= 0; k = nome.indexOf(termo, k + 1)) {
    if (!antes(k)) continue;
    if (!curto) return true;
    const depois = nome.slice(k + termo.length);
    // palavra inteira, aceitando o plural ("PIZZAS", "OVOS")
    if (/^S?(?![A-Z0-9])/.test(depois)) return true;
  }
  return false;
}

function distancia(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/**
 * Classifica pelo nome do estabelecimento (ou pelo que foi dito: "gasolina",
 * "pizza", "conta de luz"). Vence o termo mais longo. Sem nenhum, tenta de
 * novo tolerando UMA letra errada em palavras de 4+ letras ("mercdo",
 * "carrefur", "ifod").
 * `null` = não sei — e aí sim vale mandar pra IA, ou perguntar pra você.
 */
export function classificar(estabelecimento: string): Classificacao {
  const nome = normalizar(estabelecimento);

  let melhor: { categoria: Categoria; termo: string } | null = null;
  for (const regra of REGRAS) {
    for (const termo of regra.termos) {
      if (casa(nome, termo) && (!melhor || termo.length > melhor.termo.length)) {
        melhor = { categoria: regra.categoria, termo };
      }
    }
  }

  if (!melhor) {
    const palavras = nome.split(/[^A-Z0-9]+/).filter((p) => p.length >= 4);
    for (const regra of REGRAS) {
      for (const termo of regra.termos) {
        if (termo.length < 5 || /[\s=]/.test(termo)) continue;
        if (palavras.some((p) => Math.abs(p.length - termo.length) <= 1 && distancia(p, termo) <= 1)) {
          if (!melhor || termo.length > melhor.termo.length) melhor = { categoria: regra.categoria, termo };
        }
      }
    }
  }

  return melhor
    ? { categoria: melhor.categoria, confianca: 'alta', termo: melhor.termo }
    : { categoria: null, confianca: 'nenhuma' };
}

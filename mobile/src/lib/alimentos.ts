// Ícone do item da lista de compras.
//
// POR QUE EMOJI, e não uma base de ícones do GitHub: um pacote de PNG/SVG de
// alimentos custa entre 5 e 20 MB no APK, precisa de atribuição conforme a
// licença, e ainda assim não cobre tudo que você digita. Emoji já está
// instalado no aparelho, renderiza em qualquer tamanho, não pesa nada, não tem
// licença e o Android atualiza sozinho. Para "ícone ao lado do item da lista",
// ganha em todos os critérios.
//
// Casamento por palavra, do termo MAIS LONGO pro mais curto — mesma regra do
// classificador de extrato, pra "leite de coco" não virar "leite".

const MAPA: Record<string, string> = {
  // hortifruti
  abacate: '🥑', abacaxi: '🍍', abobora: '🎃', abobrinha: '🥒', acelga: '🥬',
  alface: '🥬', alho: '🧄', ameixa: '🍑', amendoim: '🥜', banana: '🍌',
  batata: '🥔', 'batata doce': '🍠', berinjela: '🍆', beterraba: '🥬',
  brocolis: '🥦', cebola: '🧅', cenoura: '🥕', cereja: '🍒', coco: '🥥',
  couve: '🥬', 'couve flor': '🥦', ervilha: '🫛', espinafre: '🥬',
  framboesa: '🫐', gengibre: '🫚', goiaba: '🍈', kiwi: '🥝', laranja: '🍊',
  limao: '🍋', maca: '🍎', mamao: '🍈', manga: '🥭', manjericao: '🌿',
  maracuja: '🍈', melancia: '🍉', melao: '🍈', milho: '🌽', morango: '🍓',
  pepino: '🥒', pera: '🍐', pessego: '🍑', pimentao: '🫑', pimenta: '🌶️',
  quiabo: '🥬', repolho: '🥬', rucula: '🥬', salsa: '🌿', tomate: '🍅',
  uva: '🍇',

  // proteina
  bacon: '🥓', bife: '🥩', camarao: '🦐', carne: '🥩', 'carne moida': '🥩',
  costela: '🍖', frango: '🍗', 'file de frango': '🍗', linguica: '🌭',
  ovo: '🥚', ovos: '🥚', peixe: '🐟', peito: '🍗', porco: '🥓',
  presunto: '🍖', salame: '🍖', salmao: '🐟', salsicha: '🌭', sardinha: '🐟',
  tilapia: '🐟', atum: '🐟',

  // laticinio
  creme: '🥛', 'creme de leite': '🥛', iogurte: '🥛', leite: '🥛',
  'leite condensado': '🥛', manteiga: '🧈', margarina: '🧈', mussarela: '🧀',
  queijo: '🧀', requeijao: '🧀',

  // padaria e mercearia
  acucar: '🍬', arroz: '🍚', aveia: '🌾', azeite: '🫒', biscoito: '🍪',
  bolacha: '🍪', bolo: '🍰', cafe: '☕', cereal: '🥣', chocolate: '🍫',
  farinha: '🌾', feijao: '🫘', granola: '🥣', 'leite em po': '🥛',
  macarrao: '🍝', mel: '🍯', molho: '🥫', 'molho de tomate': '🥫',
  oleo: '🛢️', pao: '🍞', 'pao de forma': '🍞', pipoca: '🍿', sal: '🧂',
  sopa: '🥣', tapioca: '⚪', vinagre: '🧴', lentilha: '🫘', grao: '🫘',
  'grao de bico': '🫘', castanha: '🌰', nozes: '🌰', azeitona: '🫒',

  // bebida
  agua: '💧', cerveja: '🍺', cha: '🍵', energetico: '🥤', refrigerante: '🥤',
  suco: '🧃', vinho: '🍷', whey: '🥤', achocolatado: '🥤',

  // limpeza e higiene
  absorvente: '🧻', alcool: '🧴', amaciante: '🧴', 'papel higienico': '🧻',
  desinfetante: '🧴', desodorante: '🧴', detergente: '🧴', escova: '🪥',
  esponja: '🧽', fralda: '🧷', lixo: '🗑️', 'saco de lixo': '🗑️',
  sabao: '🧼', sabonete: '🧼', shampoo: '🧴', condicionador: '🧴',
  'creme dental': '🪥', 'pasta de dente': '🪥', 'papel toalha': '🧻',

  // outros
  carvao: '🔥', fosforo: '🔥', pilha: '🔋', racao: '🐾', remedio: '💊',
  vitamina: '💊', guardanapo: '🧻',
};

// pré-ordenado por tamanho: o termo mais específico vence
const TERMOS = Object.keys(MAPA).sort((a, b) => b.length - a.length);

const normalizar = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

/** Emoji do alimento, ou 🛒 quando não reconheço. */
export function iconeDoItem(nome: string): string {
  const n = normalizar(nome);
  for (const termo of TERMOS) {
    // limite de palavra pros dois lados: "sal" não casa dentro de "salsicha"
    if (new RegExp(`(^|\\s)${termo}(\\s|$|s\\b)`).test(n)) return MAPA[termo];
  }
  return '🛒';
}

/** Sugestões enquanto você digita. */
export function sugerirItens(prefixo: string, limite = 6): string[] {
  const p = normalizar(prefixo);
  if (!p) return [];
  return TERMOS.filter((t) => t.startsWith(p))
    .sort((a, b) => a.length - b.length)
    .slice(0, limite);
}

export const TOTAL_ALIMENTOS = TERMOS.length;

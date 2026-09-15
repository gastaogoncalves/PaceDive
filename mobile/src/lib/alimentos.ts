import { Ionicons } from '@expo/vector-icons';

// Ícone do item da lista de compras.
//
// Eram emoji. Ficaram coloridos e infantis no meio de uma interface que é
// toda de traço fino — destoava. Agora são ícones de linha do mesmo conjunto
// que o resto do app usa, herdando cor e espessura.
//
// O casamento é por palavra, do termo MAIS LONGO pro mais curto, pra "batata
// doce" vencer "batata" e "sal" não casar dentro de "salsicha".

type Icone = keyof typeof Ionicons.glyphMap;

const MAPA: Record<string, Icone> = {
  // hortifruti e frutas
  abacate: 'nutrition-outline', abacaxi: 'nutrition-outline', abobora: 'nutrition-outline',
  abobrinha: 'leaf-outline', acelga: 'leaf-outline', alface: 'leaf-outline', alho: 'leaf-outline',
  ameixa: 'nutrition-outline', banana: 'nutrition-outline', batata: 'nutrition-outline',
  'batata doce': 'nutrition-outline', berinjela: 'leaf-outline', beterraba: 'leaf-outline',
  brocolis: 'leaf-outline', cebola: 'leaf-outline', cenoura: 'leaf-outline',
  cereja: 'nutrition-outline', coco: 'nutrition-outline', couve: 'leaf-outline',
  ervilha: 'leaf-outline', espinafre: 'leaf-outline', gengibre: 'leaf-outline',
  goiaba: 'nutrition-outline', kiwi: 'nutrition-outline', laranja: 'nutrition-outline',
  limao: 'nutrition-outline', maca: 'nutrition-outline', mamao: 'nutrition-outline',
  manga: 'nutrition-outline', manjericao: 'leaf-outline', maracuja: 'nutrition-outline',
  melancia: 'nutrition-outline', melao: 'nutrition-outline', milho: 'leaf-outline',
  morango: 'nutrition-outline', pepino: 'leaf-outline', pera: 'nutrition-outline',
  pessego: 'nutrition-outline', pimentao: 'leaf-outline', pimenta: 'flame-outline',
  quiabo: 'leaf-outline', repolho: 'leaf-outline', rucula: 'leaf-outline',
  salsa: 'leaf-outline', tomate: 'nutrition-outline', uva: 'nutrition-outline',

  // proteína
  bacon: 'restaurant-outline', bife: 'restaurant-outline', camarao: 'fish-outline',
  carne: 'restaurant-outline', 'carne moida': 'restaurant-outline', costela: 'restaurant-outline',
  frango: 'restaurant-outline', 'file de frango': 'restaurant-outline',
  linguica: 'restaurant-outline', ovo: 'egg-outline', ovos: 'egg-outline',
  peixe: 'fish-outline', peito: 'restaurant-outline', porco: 'restaurant-outline',
  presunto: 'restaurant-outline', salame: 'restaurant-outline', salmao: 'fish-outline',
  salsicha: 'restaurant-outline', sardinha: 'fish-outline', tilapia: 'fish-outline',
  atum: 'fish-outline',

  // laticínio
  creme: 'water-outline', 'creme de leite': 'water-outline', iogurte: 'water-outline',
  leite: 'water-outline', 'leite condensado': 'water-outline', manteiga: 'square-outline',
  margarina: 'square-outline', mussarela: 'square-outline', queijo: 'square-outline',
  requeijao: 'square-outline',

  // mercearia e padaria
  acucar: 'cube-outline', arroz: 'grid-outline', aveia: 'grid-outline', azeite: 'water-outline',
  biscoito: 'ellipse-outline', bolacha: 'ellipse-outline', bolo: 'gift-outline',
  cafe: 'cafe-outline', cereal: 'grid-outline', chocolate: 'square-outline',
  farinha: 'grid-outline', feijao: 'grid-outline', granola: 'grid-outline',
  'leite em po': 'water-outline', macarrao: 'restaurant-outline', mel: 'water-outline',
  molho: 'water-outline', 'molho de tomate': 'water-outline', oleo: 'water-outline',
  pao: 'fast-food-outline', 'pao de forma': 'fast-food-outline', pipoca: 'fast-food-outline',
  sal: 'cube-outline', sopa: 'restaurant-outline', tapioca: 'ellipse-outline',
  vinagre: 'water-outline', lentilha: 'grid-outline', grao: 'grid-outline',
  'grao de bico': 'grid-outline', castanha: 'nutrition-outline', nozes: 'nutrition-outline',
  azeitona: 'nutrition-outline',

  // bebida
  agua: 'water-outline', cerveja: 'beer-outline', cha: 'cafe-outline',
  energetico: 'flash-outline', refrigerante: 'wine-outline', suco: 'wine-outline',
  vinho: 'wine-outline', whey: 'fitness-outline', achocolatado: 'wine-outline',

  // limpeza e higiene
  absorvente: 'medkit-outline', alcool: 'flask-outline', amaciante: 'flask-outline',
  'papel higienico': 'documents-outline', desinfetante: 'flask-outline',
  desodorante: 'flask-outline', detergente: 'flask-outline', escova: 'brush-outline',
  esponja: 'ellipse-outline', fralda: 'medkit-outline', lixo: 'trash-outline',
  'saco de lixo': 'trash-outline', sabao: 'sparkles-outline', sabonete: 'sparkles-outline',
  shampoo: 'flask-outline', condicionador: 'flask-outline', 'creme dental': 'brush-outline',
  'pasta de dente': 'brush-outline', 'papel toalha': 'documents-outline',

  // outros
  carvao: 'flame-outline', fosforo: 'flame-outline', pilha: 'battery-half-outline',
  racao: 'paw-outline', remedio: 'medkit-outline', vitamina: 'medkit-outline',
  guardanapo: 'documents-outline',
};

const TERMOS = Object.keys(MAPA).sort((a, b) => b.length - a.length);

const normalizar = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

/** Ícone do item, ou o carrinho genérico quando não reconheço. */
export function iconeDoItem(nome: string): Icone {
  const n = normalizar(nome);
  for (const termo of TERMOS) {
    // limite de palavra dos dois lados: "sal" não casa dentro de "salsicha"
    if (new RegExp(`(^|\\s)${termo}(\\s|$|s\\b)`).test(n)) return MAPA[termo];
  }
  return 'cart-outline';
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

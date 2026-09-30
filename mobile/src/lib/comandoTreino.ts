import { searchExercises } from '../data/exercises';
import { porExtenso } from './extenso';

// Montar o treino falando.
//
// Gramática separada da do comando geral (`comandoVoz.ts`), e não um tipo novo
// lá dentro, porque as duas disputariam as mesmas palavras: "adicionar" abre
// uma TAREFA no comando geral. Aqui dentro da tela de treino, "adicionar
// supino" só pode ser exercício — o contexto resolve a ambiguidade que a
// gramática sozinha não resolveria.
//
// Continua sem IA, pelo mesmo motivo de sempre: o Android faz voz→texto de
// graça e no aparelho, e "quatro séries de doze" é linguagem pequena o
// bastante pra caber numa gramática determinística, que erra de forma
// previsível e testável.

export interface ExercicioFalado {
  /** O nome como foi dito, em português — é o que vai aparecer na lista. */
  nome: string;
  series: number;
  /** '12' ou '10-12'. Texto porque faixa de repetição é o normal na academia. */
  reps: string;
  peso: number | null;
  /** "tira o supino" em vez de adicionar. */
  remover: boolean;
  /** Id no banco de animações, quando o nome falado bate com algum. */
  exerciseId: string | null;
  gif: string | null;
}

const PADRAO_SERIES = 3;
const PADRAO_REPS = '10-12';


/** Tira acento e pontuação, e normaliza o espaço. */
function limpar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    // A pontuação vira espaço, MENOS a que separa decimal.
    //
    // Sem esta exceção, "12,5 kg" virava "12 5 kg" e a carga era lida como 5 —
    // o número certo estava na frase e saía do app dividido pela metade.
    .replace(/(\d)[.,](\d)/g, '$1§$2')
    .replace(/[.,!?;:]/g, ' ')
    .replace(/§/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Números por extenso viram dígitos ("cento e vinte" → 120), pra um padrão valer pros dois jeitos. */
const digitos = porExtenso;

// Os verbos que abrem a frase e não fazem parte do nome do exercício.
const ADICIONAR = /^(adicionar|adiciona|incluir|inclui|colocar|coloca|botar|bota|poe|por|novo|nova|criar|cria|quero)\b\s*/;
const REMOVER = /^(remover|remove|tirar|tira|apagar|apaga|excluir|exclui|deletar|deleta)\s+/;

// Sobras de ligação que ficam grudadas no nome depois de extrair os números.
const LIXO_FIM = /\s+(de|do|da|com|e|no|na|em|pra|para|series?|serie|repeticoes?|reps?|x)\s*$/;
const LIXO_INICIO = /^(o|a|os|as|um|uma|de|do|da|exercicio)\s+/;

// Não é comando pra montar o treino: intenção ("vou tirar o supino amanhã"),
// passado ("tirei 40kg no supino" é registro, não remoção) ou outra coisa
// ("preciso tirar foto do treino").
const NAO_E_COMANDO = /^(vou|vamos|preciso|tenho que|tirei|fiz|acho|quero tirar)\b|\bfoto\b/;

/**
 * Dicionário do que se fala pro que o catálogo de animações tem.
 *
 * O catálogo é em inglês, e ninguém na academia fala "barbell bench press".
 * São só os movimentos comuns: o resto do vocabulário vira exercício sem
 * animação, que funciona igual — o nome é texto livre.
 */
const CATALOGO: { fala: RegExp; busca: string }[] = [
  { fala: /supino (inclinado|declinado)/, busca: 'incline bench press' },
  { fala: /supino/, busca: 'bench press' },
  { fala: /agachamento/, busca: 'squat' },
  { fala: /leg press/, busca: 'leg press' },
  { fala: /levantamento terra|terra/, busca: 'deadlift' },
  { fala: /rosca (direta|martelo|alternada)?/, busca: 'curl' },
  { fala: /triceps (testa|corda|frances)?/, busca: 'triceps' },
  { fala: /remada/, busca: 'row' },
  { fala: /puxada|pulley/, busca: 'pulldown' },
  { fala: /desenvolvimento|militar/, busca: 'shoulder press' },
  { fala: /elevacao lateral/, busca: 'lateral raise' },
  { fala: /crucifixo|voador/, busca: 'fly' },
  { fala: /panturrilha/, busca: 'calf raise' },
  { fala: /abdominal|abdomen/, busca: 'crunch' },
  { fala: /cadeira extensora|extensora/, busca: 'leg extension' },
  { fala: /mesa flexora|flexora/, busca: 'leg curl' },
  { fala: /barra fixa/, busca: 'pull-up' },
  { fala: /flexao/, busca: 'push-up' },
  { fala: /afundo|avanco/, busca: 'lunge' },
  { fala: /gluteo/, busca: 'glute' },
];

/** Procura no catálogo pra trazer a animação junto. Sem achar, segue sem. */
function animacao(nome: string): { exerciseId: string | null; gif: string | null } {
  const limpo = limpar(nome);
  const entrada = CATALOGO.find((c) => c.fala.test(limpo));
  if (!entrada) return { exerciseId: null, gif: null };

  const [achado] = searchExercises(entrada.busca);
  if (!achado) return { exerciseId: null, gif: null };

  return { exerciseId: achado.id, gif: achado.gifUrl.split('/').pop() ?? null };
}

/** Devolve às palavras o acento com que foram ditas ("triceps" → "tríceps"). */
function comoFoiDito(nome: string, falado: string): string {
  const formas = new Map<string, string>();
  for (const bruta of falado.split(/\s+/)) {
    const palavra = bruta.replace(/^[.,!?;:]+|[.,!?;:]+$/g, '');
    if (palavra) formas.set(limpar(palavra), palavra.toLowerCase());
  }
  return nome
    .split(' ')
    .map((p) => formas.get(p) ?? p)
    .join(' ');
}

/** Deixa o nome apresentável: sem sobras de ligação e com a primeira maiúscula. */
function arrumarNome(bruto: string): string {
  let nome = bruto.trim();
  // Em laço: "supino reto 4 de 12 com" pode terminar em duas sobras seguidas.
  let antes: string;
  do {
    antes = nome;
    nome = nome.replace(LIXO_FIM, '').replace(LIXO_INICIO, '').trim();
  } while (nome !== antes);

  return nome.charAt(0).toUpperCase() + nome.slice(1);
}

/**
 * Lê a frase e devolve o exercício. `null` quando não sobrou nome nenhum —
 * a tela então não faz nada, em vez de criar um exercício sem nome.
 */
export function interpretarExercicio(falado: string): ExercicioFalado | null {
  const original = limpar(falado);
  if (!original || NAO_E_COMANDO.test(original)) return null;

  let texto = digitos(original);

  const remover = REMOVER.test(texto);
  texto = texto.replace(remover ? REMOVER : ADICIONAR, '');
  // "apaga o exercício leg press": a palavra "exercício" não é o nome.
  if (remover) texto = texto.replace(/^(?:(?:o|a)\s+)?exercicio\s+/, '');

  // Remover não leva número nenhum: "tira o supino" é só o nome. Com número
  // ("tira 40 no supino") é outra coisa — não remove.
  if (remover) {
    if (/\d/.test(texto)) return null;
    const nome = arrumarNome(comoFoiDito(texto, falado));
    return nome
      ? { nome, series: 0, reps: '', peso: null, remover: true, exerciseId: null, gif: null }
      : null;
  }

  // 1. A CARGA sai primeiro, porque ela também é "número + palavra" e seria
  //    confundida com repetições se ficasse pro final.
  let peso: number | null = null;
  const comPeso =
    texto.match(/\b(?:com|usando|carga(?:\s+de)?|peso(?:\s+de)?)?\s*(\d+(?:[.,]\d+)?)\s*(?:quilos?|kg|k)\b/) ??
    texto.match(/\b(?:com|usando|carga(?:\s+de)?|peso(?:\s+de)?)\s+(\d+(?:[.,]\d+)?)\b(?!\s*(?:x|de|series?|a|ate|-|por)\b)/);
  if (comPeso) {
    peso = Number(comPeso[1].replace(',', '.'));
    texto = texto.replace(comPeso[0], ' ');
  }

  // 2. Séries e repetições, do padrão mais específico pro mais solto.
  let series = PADRAO_SERIES;
  let reps = PADRAO_REPS;

  const faixa = texto.match(
    /\b(\d+)\s*(?:series?\s*)?(?:de|x|por)\s*(\d+)\s*(?:a|ate|-)\s*(\d+)\b/,
  );
  const exato = texto.match(/\b(\d+)\s*(?:series?\s*)?(?:de|x|por)\s*(\d+)\b/);
  const soSeries = texto.match(/\b(\d+)\s*series?\b/);

  if (faixa) {
    series = Number(faixa[1]);
    reps = `${faixa[2]}-${faixa[3]}`;
    texto = texto.replace(faixa[0], ' ');
  } else if (exato) {
    series = Number(exato[1]);
    reps = String(Number(exato[2]));
    texto = texto.replace(exato[0], ' ');
  } else if (soSeries) {
    series = Number(soSeries[1]);
    texto = texto.replace(soSeries[0], ' ');
  }

  // 3. Um número solto depois das repetições é a carga: "supino 4 de 10 40".
  if (peso === null && (faixa || exato)) {
    const solto = texto.match(/(?:^|\s)(\d+(?:[.,]\d+)?)\s*$/);
    if (solto) {
      peso = Number(solto[1].replace(',', '.'));
      texto = texto.replace(solto[0], ' ');
    }
  }

  // Limites de gente: ninguém fala "40 séries", e um número solto no nome não
  // pode virar série nenhuma.
  if (!Number.isFinite(series) || series < 1 || series > 20) series = PADRAO_SERIES;

  const nome = arrumarNome(comoFoiDito(texto.replace(/\s+/g, ' ').trim(), falado));
  if (!nome) return null;

  return { nome, series, reps, peso, remover: false, ...animacao(nome) };
}

/** Frase de confirmação, pra tela mostrar o que entendeu antes de gravar. */
export function descreverExercicio(e: ExercicioFalado): string {
  if (e.remover) return `Remover ${e.nome}`;
  const carga = e.peso !== null ? ` · ${String(e.peso).replace('.', ',')} kg` : '';
  return `${e.nome} — ${e.series} x ${e.reps}${carga}`;
}

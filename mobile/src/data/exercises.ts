import raw from './exerciseBank.json';

// Banco de exercícios com animação, derivado de github.com/hasaneyldrm/exercises-dataset.
// O índice embutido tem só o necessário pra busca (149 KB); o GIF vem por URL.
//
// ATRIBUIÇÃO OBRIGATÓRIA da mídia: © Gym visual — https://gymvisual.com/
// O dataset redistribui os GIFs com permissão; o código é MIT, a mídia não.
// Pra uso além de app pessoal, licencie direto com eles.
export const MEDIA_ATTRIBUTION = '© Gym visual — gymvisual.com';

const GIF_BASE = 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/';

interface RawExercise {
  id: string;
  n: string; // nome (inglês, como vem do dataset)
  b: string; // body part
  t: string; // músculo alvo
  q: string; // equipamento
  g: string; // arquivo do gif
}

export interface Exercise {
  id: string;
  name: string;
  bodyPart: string;
  target: string;
  equipment: string;
  gifUrl: string;
}

export const gifUrlFor = (file: string) => GIF_BASE + file;

export const EXERCISES: Exercise[] = (raw as RawExercise[]).map((e) => ({
  id: e.id,
  name: e.n,
  bodyPart: e.b,
  target: e.t,
  equipment: e.q,
  gifUrl: gifUrlFor(e.g),
}));

const byId = new Map(EXERCISES.map((e) => [e.id, e]));
export const exerciseById = (id: string) => byId.get(id);

// O dataset não tem português, então traduzimos os campos de filtro — que são
// poucos e fechados. O nome do exercício em si fica em inglês na busca, mas o
// que você adiciona ao treino guarda o nome que você deu.
export const BODY_PART_PT: Record<string, string> = {
  back: 'Costas',
  cardio: 'Cardio',
  chest: 'Peito',
  'lower arms': 'Antebraço',
  'lower legs': 'Panturrilha',
  neck: 'Pescoço',
  shoulders: 'Ombros',
  'upper arms': 'Braços',
  'upper legs': 'Pernas',
  waist: 'Core',
};

export const TARGET_PT: Record<string, string> = {
  abductors: 'abdutores',
  abs: 'abdômen',
  adductors: 'adutores',
  biceps: 'bíceps',
  calves: 'panturrilhas',
  'cardiovascular system': 'cardio',
  delts: 'deltoides',
  forearms: 'antebraços',
  glutes: 'glúteos',
  hamstrings: 'posteriores',
  lats: 'dorsais',
  'levator scapulae': 'pescoço',
  pectorals: 'peitoral',
  quads: 'quadríceps',
  'serratus anterior': 'serrátil',
  spine: 'coluna',
  traps: 'trapézio',
  triceps: 'tríceps',
  'upper back': 'costas',
};

export const EQUIPMENT_PT: Record<string, string> = {
  assisted: 'assistido',
  band: 'elástico',
  barbell: 'barra',
  'body weight': 'peso do corpo',
  'bosu ball': 'bosu',
  cable: 'polia',
  dumbbell: 'halter',
  'ez barbell': 'barra W',
  hammer: 'martelo',
  kettlebell: 'kettlebell',
  'leverage machine': 'máquina',
  'medicine ball': 'medicine ball',
  'olympic barbell': 'barra olímpica',
  'resistance band': 'faixa elástica',
  roller: 'rolo',
  rope: 'corda',
  'skierg machine': 'skierg',
  'sled machine': 'máquina (sled)',
  'smith machine': 'smith',
  'stability ball': 'bola suíça',
  'stationary bike': 'bike',
  'stepmill machine': 'escada',
  tire: 'pneu',
  'trap bar': 'barra hexagonal',
  'upper body ergometer': 'ergômetro',
  weighted: 'com peso',
  'wheel roller': 'roda abdominal',
};

export const BODY_PARTS = Object.keys(BODY_PART_PT).filter((b) =>
  EXERCISES.some((e) => e.bodyPart === b),
);

/** Busca por nome, músculo ou equipamento — aceita o termo em PT ou EN. */
export function searchExercises(query: string, bodyPart?: string): Exercise[] {
  const q = query
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

  return EXERCISES.filter((e) => {
    if (bodyPart && e.bodyPart !== bodyPart) return false;
    if (!q) return true;
    const alvo = [
      e.name,
      e.target,
      e.equipment,
      TARGET_PT[e.target] ?? '',
      EQUIPMENT_PT[e.equipment] ?? '',
      BODY_PART_PT[e.bodyPart] ?? '',
    ]
      .join(' ')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '');
    return q.split(/\s+/).every((termo) => alvo.includes(termo));
  });
}

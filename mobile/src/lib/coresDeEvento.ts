import { CORES_DE_EVENTO, type AppEvent, type CorDeEvento } from '../data/types';
import { PALETA_CLARA, PALETA_ESCURA, type Paleta } from '../theme/paletas';
import { eventColor } from '../theme/colors';

// A cor de um compromisso: qual é, e qual lembrar pro próximo do mesmo tipo.
//
// No banco a cor fica como hex — o do tema em uso no dia em que foi marcada.
// Por isso cada hex é traduzido de volta pro NOME da cor (azul, verde...) e
// desenhado na versão do tema de agora; senão um compromisso marcado no
// escuro aparecia com o tom do escuro no tema claro, apagado.

/** O âmbar saiu da lista (o dono rejeitou o tom); os antigos viram petróleo. */
const LEGADO: Record<string, CorDeEvento> = { warning: 'teal', orange: 'teal' };

/** "#2C4BC4" -> "blue", procurando nos dois temas. `null` se não for de nenhum. */
export function nomeDaCor(hex: string | null | undefined): CorDeEvento | null {
  if (!hex) return null;
  const alvo = hex.toUpperCase();
  for (const paleta of [PALETA_CLARA, PALETA_ESCURA]) {
    for (const nome of [...CORES_DE_EVENTO, ...Object.keys(LEGADO)]) {
      const valor = (paleta as unknown as Record<string, string>)[nome];
      if (valor && valor.toUpperCase() === alvo) return LEGADO[nome] ?? (nome as CorDeEvento);
    }
  }
  return null;
}

/** A cor que o compromisso deve ter na tela, no tema em uso. */
export function corNaTela(e: Pick<AppEvent, 'color' | 'type'>, colors: Paleta): string {
  const nome = nomeDaCor(e.color);
  if (nome) return colors[nome];
  return e.color ?? eventColor(colors)[e.type] ?? colors.onSurfaceMuted;
}

/** "Reunião " e "reunião" são o mesmo tipo. */
export const mesmoTipo = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * A cor que o tipo já usa: a do compromisso mais recente dele com cor.
 *
 * É o que evita perguntar a cor de novo a cada "Reunião" nova. O mais recente
 * (maior id) vence porque é o que reflete a última escolha.
 */
export function corDoTipo(eventos: AppEvent[], tipo: string, ignorarId?: number): CorDeEvento | null {
  const doTipo = eventos
    .filter((e) => e.id !== ignorarId && mesmoTipo(e.type, tipo) && nomeDaCor(e.color))
    .sort((a, b) => b.id - a.id);
  return doTipo.length > 0 ? nomeDaCor(doTipo[0].color) : null;
}

/** Sem histórico: a cor padrão dos tipos sugeridos (reunião azul, prova vermelha...). */
export function corPadraoDoTipo(tipo: string): CorDeEvento {
  return nomeDaCor(eventColor(PALETA_CLARA)[tipo]) ?? 'blue';
}

import { addDays, fromISODate, toISODate } from './date';
import type { AppEvent, EventRepeat } from '../data/types';

// Quando um compromisso que se repete acontece.
//
// A repetição era decorativa: o app guardava "toda semana" e mostrava o rótulo,
// mas nada expandia o evento — ele aparecia uma vez, na data em que foi criado,
// e nunca mais. Quem marcasse a academia de segunda achava que tinha uma
// agenda semanal e tinha um compromisso só, no passado.
//
// Aqui a regra vira datas. É função pura e sem estado justamente pra ser
// testável: recorrência erra em datas que só aparecem meses depois (dia 31 em
// fevereiro, último dia útil que cai em feriado), e esse é o tipo de erro que
// não se descobre olhando a tela.

/** Teto de segurança: nenhuma janela razoável precisa de mais que isto. */
const MAXIMO_DE_OCORRENCIAS = 400;

/** O último dia do mês de uma data. */
function ultimoDiaDoMes(ano: number, mes: number): Date {
  return new Date(ano, mes + 1, 0);
}

/**
 * O último dia ÚTIL do mês — sábado e domingo voltam pra sexta.
 *
 * Feriado não entra: exigiria uma tabela de feriados que muda todo ano e varia
 * por cidade, e errar um feriado seria pior que não prometer nada. "Último dia
 * útil" aqui quer dizer "última segunda a sexta", que é o que resolve conta a
 * pagar e fechamento de mês.
 */
function ultimoDiaUtilDoMes(ano: number, mes: number): Date {
  const d = ultimoDiaDoMes(ano, mes);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
  return d;
}

/**
 * As datas em que o evento acontece dentro da janela [de, ate].
 *
 * A janela é obrigatória porque "toda semana" não tem fim: sem limite, isto
 * seria um laço infinito.
 */
export function ocorrencias(evento: AppEvent, de: string, ate: string): string[] {
  const inicio = evento.date;
  const datas: string[] = [];

  const dentro = (iso: string) => iso >= de && iso <= ate && iso >= inicio;
  const empurra = (iso: string) => {
    if (dentro(iso)) datas.push(iso);
  };

  switch (evento.repeat) {
    case 'diaria':
    case 'semanal':
    case 'quinzenal': {
      // "Todo dia" (2.66.0, a rotina do widget: creatina de manhã e à noite)
      const passo = evento.repeat === 'diaria' ? 1 : evento.repeat === 'semanal' ? 7 : 14;
      // Começa na primeira ocorrência DENTRO da janela, e não na data original:
      // um evento criado há dois anos não pode custar cem voltas de laço.
      let atual = inicio;
      if (atual < de) {
        const diasAte = Math.floor(
          (fromISODate(de).getTime() - fromISODate(inicio).getTime()) / 86_400_000,
        );
        atual = addDays(inicio, Math.ceil(diasAte / passo) * passo);
      }
      for (let i = 0; atual <= ate && i < MAXIMO_DE_OCORRENCIAS; i++) {
        empurra(atual);
        atual = addDays(atual, passo);
      }
      break;
    }

    case 'mensal':
    case 'mensal_ultimo':
    case 'mensal_ultimo_util': {
      const original = fromISODate(inicio);
      const diaEscolhido = original.getDate();
      const primeiro = fromISODate(de);

      for (let i = 0; i < MAXIMO_DE_OCORRENCIAS; i++) {
        const ano = primeiro.getFullYear();
        const mes = primeiro.getMonth() + i;
        const alvo = new Date(ano, mes, 1);
        if (toISODate(alvo) > ate) break;

        let dia: Date;
        if (evento.repeat === 'mensal_ultimo') {
          dia = ultimoDiaDoMes(alvo.getFullYear(), alvo.getMonth());
        } else if (evento.repeat === 'mensal_ultimo_util') {
          dia = ultimoDiaUtilDoMes(alvo.getFullYear(), alvo.getMonth());
        } else {
          // Dia fixo: mês curto encosta no último dia que existe. Dia 31 em
          // fevereiro vira 28 — pular o mês seria pior, porque a conta do dia
          // 31 vence em fevereiro do mesmo jeito.
          const ultimo = ultimoDiaDoMes(alvo.getFullYear(), alvo.getMonth()).getDate();
          dia = new Date(alvo.getFullYear(), alvo.getMonth(), Math.min(diaEscolhido, ultimo));
        }
        empurra(toISODate(dia));
      }
      break;
    }

    case 'anual': {
      const original = fromISODate(inicio);
      for (let ano = fromISODate(de).getFullYear(); ano <= fromISODate(ate).getFullYear(); ano++) {
        const ultimo = ultimoDiaDoMes(ano, original.getMonth()).getDate();
        empurra(toISODate(new Date(ano, original.getMonth(), Math.min(original.getDate(), ultimo))));
      }
      break;
    }

    default:
      empurra(inicio);
  }

  return datas;
}

/**
 * Espalha a lista de eventos pela janela, um item por ocorrência.
 *
 * O `id` se repete entre as cópias de propósito: elas são o MESMO compromisso
 * em dias diferentes, e apagar uma apaga a série — que é o que se espera de
 * "toda semana".
 */
export function expandir(eventos: AppEvent[], de: string, ate: string): AppEvent[] {
  return eventos
    .flatMap((e) => ocorrencias(e, de, ate).map((date) => ({ ...e, date })))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''));
}

/** Os rótulos, contando o que a regra faz com a data escolhida. */
export function rotuloDeRepeticao(r: EventRepeat, date: string): string {
  const dia = Number(date.slice(8, 10));
  switch (r) {
    case 'diaria':
      return 'Todo dia';
    case 'semanal':
      return 'Toda semana';
    case 'quinzenal':
      return 'A cada 15 dias';
    case 'mensal':
      return `Todo mês, dia ${dia}`;
    case 'mensal_ultimo':
      return 'Último dia do mês';
    case 'mensal_ultimo_util':
      return 'Último dia útil do mês';
    case 'anual':
      return `Todo ano, ${dia}/${Number(date.slice(5, 7))}`;
    default:
      return 'Uma vez';
  }
}

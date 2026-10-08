import type React from 'react';
import { File, Paths } from 'expo-file-system';
import { expandir } from '../lib/recorrencia';
import { corNaTela } from '../lib/coresDeEvento';
import { EVENT_LABEL, type AppEvent } from '../data/types';
import { PALETA_CLARA } from '../theme/paletas';
import { addDays, todayISO } from '../lib/date';
import { diaDoWidget, type CompromissoDoWidget } from '../lib/widgetAgenda';
import { temWidget } from './temWidget';

// O widget roda com o app fechado: ele não busca nada na internet, só lê o
// que o app deixou aqui na última vez que viu a agenda (os próximos 60 dias,
// com a repetição já expandida e a cor já resolvida). A cada virada de hora o
// Android pede pra redesenhar e o que já passou sai.

export const NOMES_DOS_WIDGETS = ['AgendaCurta', 'AgendaGrande'] as const;
const arquivo = () => new File(Paths.document, 'widget-agenda.json');

export function lerCompromissos(): CompromissoDoWidget[] {
  try {
    const f = arquivo();
    if (!f.exists) return [];
    return JSON.parse(f.textSync()) as CompromissoDoWidget[];
  } catch {
    return [];
  }
}

/** A árvore de um widget pelo nome, com o dia de agora. */
export function desenhar(nome: string): React.JSX.Element {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { WidgetAgendaCurta, WidgetAgendaGrande } = require('./WidgetAgenda') as typeof import('./WidgetAgenda');
  const dia = diaDoWidget(lerCompromissos(), new Date());
  return nome === 'AgendaCurta' ? <WidgetAgendaCurta dia={dia} /> : <WidgetAgendaGrande dia={dia} />;
}

/** Chamado pela Agenda sempre que os compromissos chegam ou mudam. */
export function atualizarWidget(eventos: AppEvent[]): void {
  if (!temWidget) return;
  try {
    const hoje = todayISO();
    const lista: CompromissoDoWidget[] = expandir(eventos, hoje, addDays(hoje, 60)).map((e) => ({
      date: e.date,
      time: e.time ?? null,
      title: e.title,
      cor: corNaTela(e, PALETA_CLARA),
      tipo: EVENT_LABEL[e.type] ?? e.type,
    }));
    arquivo().write(JSON.stringify(lista));
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requestWidgetUpdate } = require('react-native-android-widget') as typeof import('react-native-android-widget');
    for (const nome of NOMES_DOS_WIDGETS) {
      requestWidgetUpdate({ widgetName: nome, renderWidget: () => desenhar(nome) }).catch(() => {});
    }
  } catch {
    // sem disco ou sem a peça: o widget fica com o que tinha
  }
}

/** Registra quem responde ao Android (widget adicionado, hora de redesenhar). Chamado no index.ts. */
export function registrarWidget(): void {
  if (!temWidget) return;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { registerWidgetTaskHandler } = require('react-native-android-widget') as typeof import('react-native-android-widget');
  registerWidgetTaskHandler(async ({ widgetInfo, widgetAction, renderWidget }) => {
    if (widgetAction === 'WIDGET_DELETED') return;
    renderWidget(desenhar(widgetInfo.widgetName));
  });
}

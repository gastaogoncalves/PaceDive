import type React from 'react';
import { File, Paths } from 'expo-file-system';
import { expandir } from '../lib/recorrencia';
import { corNaTela } from '../lib/coresDeEvento';
import { EVENT_LABEL, type AppEvent } from '../data/types';
import { PALETA_CLARA } from '../theme/paletas';
import { addDays, todayISO } from '../lib/date';
import { diaDoWidget, mesDoWidget, type CompromissoDoWidget } from '../lib/widgetAgenda';
import { ARQUIVO_VAZIO, alternar, itensDaRotina, juntarMarcados, rotinaDeHoje, type ArquivoDaRotina } from '../lib/rotinaDoDia';
import { lerFundo, opacidadeDoFundo, type FundoDoWidget } from '../lib/fundoDoWidget';
import { temWidget } from './temWidget';

// O widget roda com o app fechado: ele não busca nada na internet, só lê o
// que o app deixou aqui na última vez que viu a agenda (os próximos 60 dias,
// com a repetição já expandida e a cor já resolvida). A cada virada de hora o
// Android pede pra redesenhar e o que já passou sai.

export const NOMES_DOS_WIDGETS = ['AgendaCurta', 'AgendaGrande', 'Rotina'] as const;
const arquivo = () => new File(Paths.document, 'widget-agenda.json');
const arquivoDaRotina = () => new File(Paths.document, 'widget-rotina.json');
const arquivoDoFundo = () => new File(Paths.document, 'widget-fundo.json');

/** O fundo que a pessoa escolheu (Personalização); sem arquivo, o padrão. */
export function fundoDosWidgets(): FundoDoWidget {
  try {
    const f = arquivoDoFundo();
    return lerFundo(f.exists ? JSON.parse(f.textSync()) : undefined);
  } catch {
    return lerFundo(undefined);
  }
}

/** Troca o fundo e redesenha os widgets que estão na tela. */
export function trocarFundoDosWidgets(fundo: FundoDoWidget): void {
  if (!temWidget) return;
  try {
    arquivoDoFundo().write(JSON.stringify(fundo));
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requestWidgetUpdate } = require('react-native-android-widget') as typeof import('react-native-android-widget');
    for (const nome of NOMES_DOS_WIDGETS) {
      requestWidgetUpdate({ widgetName: nome, renderWidget: () => desenhar(nome) }).catch(() => {});
    }
  } catch {
    // sem disco: fica o que estava
  }
}

function lerRotina(): ArquivoDaRotina {
  try {
    const f = arquivoDaRotina();
    if (!f.exists) return ARQUIVO_VAZIO;
    return { ...ARQUIVO_VAZIO, ...(JSON.parse(f.textSync()) as ArquivoDaRotina) };
  } catch {
    return ARQUIVO_VAZIO;
  }
}

function gravarRotina(a: ArquivoDaRotina): void {
  try {
    arquivoDaRotina().write(JSON.stringify(a));
  } catch {
    // sem disco: o widget fica com o que tinha
  }
}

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
  const fundo = opacidadeDoFundo(fundoDosWidgets());
  if (nome === 'Rotina') {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { WidgetRotina } = require('./WidgetRotina') as typeof import('./WidgetRotina');
    const hoje = todayISO();
    return <WidgetRotina rotina={rotinaDeHoje(lerRotina(), hoje)} hoje={hoje} fundo={fundo} />;
  }
  if (nome === 'AgendaCurta') return <WidgetAgendaCurta dia={diaDoWidget(lerCompromissos(), new Date())} fundo={fundo} />;
  return <WidgetAgendaGrande mes={mesDoWidget(lerCompromissos(), new Date())} fundo={fundo} />;
}

/** Chamado pela Agenda sempre que os compromissos chegam ou mudam. */
export function atualizarWidget(eventos: AppEvent[]): void {
  if (!temWidget) return;
  try {
    const hoje = todayISO();
    const lista: CompromissoDoWidget[] = expandir(eventos.filter((e) => e.repeat !== 'diaria'), hoje, addDays(hoje, 60)).map((e) => ({
      date: e.date,
      time: e.time ?? null,
      title: e.title,
      cor: corNaTela(e, PALETA_CLARA),
      tipo: EVENT_LABEL[e.type] ?? e.type,
    }));
    arquivo().write(JSON.stringify(lista));
    gravarRotina({ ...lerRotina(), itens: itensDaRotina(eventos, hoje, (e) => corNaTela(e as AppEvent, PALETA_CLARA)) });
    sincronizarRotina().catch(() => {});
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requestWidgetUpdate } = require('react-native-android-widget') as typeof import('react-native-android-widget');
    for (const nome of NOMES_DOS_WIDGETS) {
      requestWidgetUpdate({ widgetName: nome, renderWidget: () => desenhar(nome) }).catch(() => {});
    }
  } catch {
    // sem disco ou sem a peça: o widget fica com o que tinha
  }
}

/**
 * Manda pro servidor o que foi marcado no widget e traz o que foi marcado em
 * outro lugar (app, site). Sem internet: a fila espera a próxima vez.
 */
async function enviarPendentes(): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { marcarFeito } = require('../data/api') as typeof import('../data/api');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { carregarSessao, tokenAtual } = require('../data/session') as typeof import('../data/session');
  // com o app fechado, a sessão ainda não foi lida do cofre
  if (!tokenAtual()) await carregarSessao();
  if (!tokenAtual()) return;
  for (const p of [...lerRotina().pendentes]) {
    await marcarFeito(p);
    const agora = lerRotina();
    gravarRotina({ ...agora, pendentes: agora.pendentes.filter((x) => !(x.eventId === p.eventId && x.date === p.date && x.feito === p.feito)) });
  }
}

export async function sincronizarRotina(): Promise<void> {
  if (!temWidget) return;
  await enviarPendentes().catch(() => {});
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { getMarcados } = require('../data/api') as typeof import('../data/api');
  const hoje = todayISO();
  const desde = addDays(hoje, -7);
  const doServidor = await getMarcados(desde, hoje);
  gravarRotina(juntarMarcados(lerRotina(), doServidor, hoje, desde));
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { requestWidgetUpdate } = require('react-native-android-widget') as typeof import('react-native-android-widget');
  requestWidgetUpdate({ widgetName: 'Rotina', renderWidget: () => desenhar('Rotina') }).catch(() => {});
}

/** Marcou/desmarcou no app: o widget acompanha na hora. */
export function marcarNoWidget(eventId: number, date: string, feito: boolean): void {
  if (!temWidget) return;
  const a = lerRotina();
  const ja = (a.marcados[date] ?? []).includes(eventId);
  if (ja !== feito) {
    // muda só o desenho; o app já mandou pro servidor
    const novo = alternar(a, eventId, date);
    gravarRotina({ ...novo, pendentes: a.pendentes });
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { requestWidgetUpdate } = require('react-native-android-widget') as typeof import('react-native-android-widget');
  requestWidgetUpdate({ widgetName: 'Rotina', renderWidget: () => desenhar('Rotina') }).catch(() => {});
}

/** Registra quem responde ao Android (widget adicionado, hora de redesenhar). Chamado no index.ts. */
export function registrarWidget(): void {
  if (!temWidget) return;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { registerWidgetTaskHandler } = require('react-native-android-widget') as typeof import('react-native-android-widget');
  registerWidgetTaskHandler(async ({ widgetInfo, widgetAction, renderWidget, clickAction, clickActionData }) => {
    if (widgetAction === 'WIDGET_DELETED') return;
    if (widgetAction === 'WIDGET_CLICK' && clickAction === 'MARCAR' && clickActionData) {
      // Marca na hora (o quadradinho muda já), e manda pro servidor depois.
      gravarRotina(alternar(lerRotina(), Number(clickActionData.eventId), String(clickActionData.date)));
      renderWidget(desenhar(widgetInfo.widgetName));
      await enviarPendentes().catch(() => {});
      return;
    }
    renderWidget(desenhar(widgetInfo.widgetName));
  });
}

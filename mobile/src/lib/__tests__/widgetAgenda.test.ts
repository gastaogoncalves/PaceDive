import assert from 'node:assert/strict';
import { diaDoWidget, linhaDoResto, type CompromissoDoWidget } from '../widgetAgenda';

const c = (date: string, time: string | null, title: string): CompromissoDoWidget => ({ date, time, title, cor: '#3A86FF', tipo: 'Faculdade' });
// quinta, 8/10/2026, 13:00
const agora = new Date(2026, 9, 8, 13, 0);

// nada marcado daqui pra frente
assert.equal(diaDoWidget([c('2026-10-07', '10:00', 'Ontem')], agora), null);

// hoje ainda tem algo: é hoje, e o que já passou sai
{
  const d = diaDoWidget([c('2026-10-08', '08:00', 'Daily'), c('2026-10-08', '19:00', 'Aula'), c('2026-10-09', '08:45', 'Reunião')], agora)!;
  assert.equal(d.titulo, 'Hoje');
  assert.deepEqual(d.itens.map((i) => i.title), ['Aula']);
  assert.equal(d.total, 1);
}

// hoje acabou: pula pro próximo dia marcado (amanhã)
{
  const d = diaDoWidget([c('2026-10-08', '08:00', 'Daily'), c('2026-10-09', '19:00', 'Aula'), c('2026-10-09', '08:45', 'Reunião')], agora)!;
  assert.equal(d.titulo, 'Amanhã');
  assert.equal(d.dataCurta, '9 de out');
  assert.equal(d.sigla, 'SEX');
  assert.deepEqual(d.itens.map((i) => i.title), ['Reunião', 'Aula']);
}

// dia com 4: os 2 primeiros pela hora (dia todo antes) e o resto
{
  const d = diaDoWidget(
    [c('2026-10-14', '21:00', 'Academia'), c('2026-10-14', '08:00', 'Daily'), c('2026-10-14', null, 'Entrega'), c('2026-10-14', '19:00', 'Aula')],
    agora,
  )!;
  assert.equal(d.titulo, 'Quarta');
  assert.equal(d.total, 4);
  assert.deepEqual(d.itens.map((i) => i.title), ['Entrega', 'Daily']);
  assert.equal(linhaDoResto(d.resto), '+2 mais tarde · 19:00 Aula, 21:00 Academia');
}

// "dia todo" de hoje continua valendo até o dia acabar
assert.equal(diaDoWidget([c('2026-10-08', null, 'Feriado')], agora)!.titulo, 'Hoje');

// virada de mês
assert.equal(diaDoWidget([c('2026-11-01', '10:00', 'X')], new Date(2026, 9, 31, 23, 0))!.titulo, 'Amanhã');

console.log('widgetAgenda.test ok');

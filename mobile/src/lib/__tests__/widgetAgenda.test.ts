import assert from 'node:assert/strict';
import { diaDoWidget, linhaDoResto, mesDoWidget, type CompromissoDoWidget } from '../widgetAgenda';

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

// o mês do widget grande (referência do dono: 10 de setembro, quinta)
{
  const m = mesDoWidget([c('2026-09-10', '19:00', 'Aula'), { ...c('2026-09-10', '08:00', 'Daily'), cor: '#Daily' }, c('2026-10-02', '08:00', 'Fora')], new Date(2026, 8, 10, 12, 0));
  assert.equal(m.mes, 'SET.');
  assert.equal(m.numero, 10);
  assert.equal(m.semana, 'quinta-feira');
  assert.equal(m.semanas.length, 5);
  assert.deepEqual(m.semanas[0].map((d) => d?.numero ?? 0), [0, 0, 1, 2, 3, 4, 5]);
  const dez = m.semanas[1][4]!;
  assert.deepEqual([dez.numero, dez.hoje, dez.cor], [10, true, '#Daily']);
  assert.equal(m.semanas.flat().filter((d) => d?.cor).length, 1);
  assert.deepEqual(m.semanas[4].map((d) => d?.numero ?? 0), [27, 28, 29, 30, 0, 0, 0]);
}
// outubro de 2026 começa na quinta: 5 semanas; agosto/2026 começa no sábado: 6
assert.equal(mesDoWidget([], new Date(2026, 7, 1)).semanas.length, 6);

console.log('widgetAgenda.test ok');

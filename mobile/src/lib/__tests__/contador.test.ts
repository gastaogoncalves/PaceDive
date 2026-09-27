// O contador mede tempo por subtração de marcas, não por tique. Aqui se prova
// que pausa, retomada, relógio que volta e o resumo por atividade dão certo.

import {
  continuar,
  decorrido,
  duracaoEmMs,
  formatarDuracao,
  formatarRelogio,
  iniciar,
  pausar,
  resumir,
  type Registro,
} from '../contador';

let falhas = 0;
function igual<T>(obtido: T, esperado: T, descricao: string) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${descricao}${ok ? '' : `  esperado=${JSON.stringify(esperado)} obtido=${JSON.stringify(obtido)}`}`);
}

const S = 1000;
const MIN = 60 * S;

console.log('--- cronômetro ---');
{
  const c = iniciar('Casa → trabalho', 0);
  igual(decorrido(c, 5 * MIN), 5 * MIN, 'rodando conta o tempo desde o início');

  const pausado = pausar(c, 5 * MIN);
  igual(decorrido(pausado, 60 * MIN), 5 * MIN, 'pausado não conta, por mais tempo que passe');

  const voltou = continuar(pausado, 60 * MIN);
  igual(decorrido(voltou, 62 * MIN), 7 * MIN, 'retomado soma só o trecho novo');

  igual(pausar(pausado, 99 * MIN), pausado, 'pausar o que já está pausado não muda nada');
  igual(continuar(voltou, 99 * MIN), voltou, 'continuar o que já roda não muda nada');

  // O app fechado por uma hora: nada roda, e a subtração ainda dá certo.
  igual(decorrido(iniciar('x', 1_000), 1_000 + 3600 * S), 3600 * S, 'app fechado não perde tempo');

  // Relógio do aparelho voltou 10 minutos com o cronômetro rodando.
  const trecho = continuar(pausar(iniciar('x', 0), 3 * MIN), 20 * MIN);
  igual(decorrido(trecho, 10 * MIN), 3 * MIN, 'relógio que volta não desconta o já medido');
}

console.log('\n--- formatos ---');
igual(formatarRelogio(7 * S + 123), '0:07,123', 'segundos com milésimos');
igual(formatarRelogio(12 * MIN + 34 * S + 56), '12:34,056', 'milésimos com zero à esquerda');
igual(formatarRelogio(3723 * S + 4), '1:02:03,004', 'horas');
igual(formatarRelogio(-5), '0:00,000', 'negativo vira zero');
igual(formatarRelogio(999.9), '0:00,999', 'fração de ms é cortada, não arredondada pra cima');
igual(formatarDuracao(45 * S + 123), '45,123 s', 'curto em segundos, com milésimos');
igual(formatarDuracao(23 * MIN + 10 * S + 5), '23:10,005', 'minutos no formato do relógio');
igual(duracaoEmMs({ seconds: 3, millis: 2_845 }), 2_845, 'usa o tempo exato quando existe');
igual(duracaoEmMs({ seconds: 3, millis: null }), 3_000, 'medição antiga vale pelos segundos');

console.log('\n--- resumo por atividade ---');
{
  const registros: Registro[] = [
    { id: 1, label: 'Casa → trabalho', startedAt: '2026-09-20T08:00:00.000Z', seconds: 25 * 60 },
    { id: 2, label: 'casa → trabalho ', startedAt: '2026-09-22T08:00:00.000Z', seconds: 21 * 60 },
    { id: 3, label: 'Casa  →  Trabalho', startedAt: '2026-09-23T08:00:00.000Z', seconds: 23 * 60, millis: 23 * MIN + 300 },
    { id: 4, label: 'Lavar a louça', startedAt: '2026-09-24T20:00:00.000Z', seconds: 12 * 60 },
    { id: 5, label: '   ', startedAt: '2026-09-24T21:00:00.000Z', seconds: 60 },
  ];
  const r = resumir(registros);

  igual(r.length, 2, 'grafia diferente é a mesma atividade; nome vazio fica de fora');
  igual(r[0].rotulo, 'Lavar a louça', 'a usada mais recentemente vem primeiro');
  igual(
    { vezes: r[1].vezes, ultimo: r[1].ultimo, media: r[1].media, melhor: r[1].melhor },
    { vezes: 3, ultimo: 23 * MIN + 300, media: 23 * MIN + 100, melhor: 21 * MIN },
    'última, média e melhor de uma rota',
  );
  igual(r[1].rotulo, 'Casa  →  Trabalho', 'mostra o nome como foi escrito da última vez');
  igual(resumir([]), [], 'sem registros, sem resumo');
}

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

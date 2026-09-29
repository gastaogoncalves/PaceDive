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
  marcar,
  trechosDe,
  resumirTrechos,
  lerDuracao,
  meioPrincipal,
  pontasDoRotulo,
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
igual(formatarRelogio(7 * S + 123), '00:00:07', 'segundos, milésimos não aparecem');
igual(formatarRelogio(3 * MIN + 27 * S + 999), '00:03:27', 'não arredonda pra cima');
igual(formatarRelogio(3723 * S), '01:02:03', 'horas com dois dígitos');
igual(formatarRelogio(-5), '00:00:00', 'negativo vira zero');
igual(formatarDuracao(23 * MIN + 10 * S + 5), '00:23:10', 'duração no mesmo formato');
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

console.log('\n--- meio e pontos marcados (pedido do dono: casa → estação → faculdade) ---');
{
  // Sai de moto; na estação (12 min) marca o ponto e segue de trem; chega aos 40.
  let c = iniciar('Casa → Faculdade', 0, 'moto');
  c = marcar(c, 'Estação', 'trem', 12 * MIN);
  igual(c.marcas, [{ nome: 'Estação', ms: 12 * MIN, meio: 'moto' }], 'o ponto guarda o tempo até ali e o meio do trecho');
  igual(c.meio, 'trem', 'o próximo trecho começa com o meio escolhido');
  const trechos = trechosDe(c, 40 * MIN);
  igual(trechos, [
    { ate: 'Estação', ms: 12 * MIN, meio: 'moto' },
    { ate: null, ms: 28 * MIN, meio: 'trem' },
  ], 'dois trechos: até a estação (moto) e da estação à chegada (trem)');
  igual(meioPrincipal(trechos), 'trem', 'o meio da medição é o do trecho mais longo');
  // Pausa não conta no trecho.
  let p = iniciar('X', 0, 'a_pe');
  p = pausar(p, 5 * MIN);
  p = continuar(p, 20 * MIN);
  p = marcar(p, 'Meio', 'a_pe', 25 * MIN);
  igual(p.marcas?.[0].ms, 10 * MIN, 'pausa não entra no tempo do ponto');
  igual(trechosDe(iniciar('Y', 0), 3 * MIN), [{ ate: null, ms: 3 * MIN, meio: null }], 'sem marcação: um trecho só');
}

console.log('\n--- nomes das pontas ---');
igual(pontasDoRotulo('Casa → Faculdade'), { origem: 'Casa', destino: 'Faculdade' }, 'seta');
igual(pontasDoRotulo('casa -> trabalho'), { origem: 'casa', destino: 'trabalho' }, 'seta de texto');
igual(pontasDoRotulo('Casa até a academia'), { origem: 'Casa', destino: 'a academia' }, '"até"');
igual(pontasDoRotulo('Corrida'), { origem: 'Início', destino: 'Chegada' }, 'sem pontas: Início/Chegada');

console.log('\n--- média por trecho ---');
{
  const reg = (id: number, dia: string, estacao: number, total: number, meio2 = 'trem'): Registro => ({
    id, label: 'Casa → Faculdade', startedAt: `2026-09-${dia}T07:00:00Z`, seconds: total / 1000, millis: total,
    mode: 'trem',
    segments: [
      { ate: 'Estação', ms: estacao, meio: 'moto' },
      { ate: null, ms: total - estacao, meio: meio2 as never },
    ],
  });
  const t = resumirTrechos([reg(1, '28', 12 * MIN, 40 * MIN), reg(2, '29', 10 * MIN, 36 * MIN), reg(3, '27', 10 * MIN, 50 * MIN, 'a_pe')]);
  const trem = t.find((x) => x.nome === 'Estação → Faculdade' && x.meio === 'trem');
  igual(trem && { vezes: trem.vezes, media: trem.media, melhor: trem.melhor }, { vezes: 2, media: 27 * MIN, melhor: 26 * MIN }, 'estação → faculdade de trem: média das duas vezes');
  igual(t.find((x) => x.nome === 'Casa → Estação')?.media, Math.round((12 + 10 + 10) / 3 * MIN), 'casa → estação de moto: média das três');
  igual(t.some((x) => x.nome === 'Estação → Faculdade' && x.meio === 'a_pe'), true, 'a pé fica separado do trem');
  const semPonto: Registro = { id: 9, label: 'Casa → Faculdade', startedAt: '2026-09-26T07:00:00Z', seconds: 60, millis: 60000 };
  igual(resumirTrechos([semPonto]).length, 0, 'medição sem ponto marcado não vira trecho');
  // Resumo por rota separa por meio.
  const r = resumir([{ ...semPonto, mode: 'moto' }, { ...semPonto, id: 10, mode: 'a_pe', millis: 120000 }]);
  igual(r.length, 2, 'mesma rota de moto e a pé: dois resumos');
}

console.log('\n--- tempo digitado na edição ---');
igual(lerDuracao('00:25:10'), (25 * 60 + 10) * S, 'hh:mm:ss');
igual(lerDuracao('25:10'), (25 * 60 + 10) * S, 'mm:ss');
igual(lerDuracao('1:05:00'), 65 * MIN, 'uma hora e cinco');
igual(lerDuracao('25'), 25 * MIN, 'só o número = minutos');
igual(lerDuracao('2,5'), 150 * S, 'vírgula: 2,5 min');
igual(lerDuracao('10:75'), null, 'segundo 75 não existe');
igual(lerDuracao('abc'), null, 'texto: não lê');
igual(lerDuracao('0'), null, 'zero não é medição');

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

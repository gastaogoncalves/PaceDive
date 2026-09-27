// Os números do Perfil: semana, sequência, meta e conquistas.

import { conquistas, inicioDaSemana, metaSemanal, semanasSeguidas, treinosNaSemana } from '../perfil';

let falhas = 0;
function igual<T>(obtido: T, esperado: T, descricao: string) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${descricao}${ok ? '' : `  esperado=${JSON.stringify(esperado)} obtido=${JSON.stringify(obtido)}`}`);
}

// 2026-09-27 é um domingo.
const HOJE = '2026-09-30'; // quarta

console.log('--- semana ---');
igual(inicioDaSemana(HOJE), '2026-09-27', 'a semana começa no domingo');
igual(inicioDaSemana('2026-09-27'), '2026-09-27', 'o próprio domingo');
igual(
  treinosNaSemana(['2026-09-26', '2026-09-28', '2026-09-28', '2026-09-30'], HOJE),
  2,
  'conta dias diferentes da semana; sábado anterior fica de fora',
);

console.log('\n--- sequência ---');
igual(semanasSeguidas(['2026-09-28', '2026-09-22', '2026-09-15'], HOJE), 3, 'três semanas seguidas');
igual(semanasSeguidas(['2026-09-22', '2026-09-15'], HOJE), 2, 'semana atual sem treino ainda não quebra');
igual(semanasSeguidas(['2026-09-28', '2026-09-15'], HOJE), 1, 'semana em branco quebra');
igual(semanasSeguidas([], HOJE), 0, 'sem treino, zero');

console.log('\n--- meta ---');
igual(metaSemanal([{ name: 'Academia', days: [false, true, true, true, true, true, false] }]), 5, 'dias do hábito de academia');
igual(metaSemanal([{ name: 'Ler', days: [true, true, true, true, true, true, true] }]), null, 'sem hábito de treino, sem meta');

console.log('\n--- conquistas ---');
{
  const c = conquistas({ treinos: 12, semanasSeguidas: 0, tarefasFeitas: 0, medicoes: 1 });
  igual(
    c.filter((x) => x.feita).map((x) => x.titulo),
    ['10 treinos', 'Primeira medição'],
    'mostra só a maior feita de cada trilha',
  );
  igual(
    c.filter((x) => !x.feita).map((x) => `${x.titulo} ${x.atual}/${x.alvo}`),
    ['50 treinos 12/50', '2 semanas seguidas 0/2', 'Primeira tarefa 0/1', '10 medições 1/10'],
    'e a próxima de cada trilha, com o progresso',
  );
  igual(c[0].feita, true, 'feitas primeiro');
}

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

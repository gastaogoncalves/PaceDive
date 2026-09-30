// Montar o treino falando.
//
// Testado porque é gramática: ela erra de forma previsível, e o teste é o que
// mantém a previsibilidade quando um padrão novo entra. Cada caso aqui é uma
// frase que uma pessoa diria de pé na academia, com o celular na mão.

import { interpretarExercicio, descreverExercicio } from '../comandoTreino';

let falhas = 0;

function eq(frase: string, esperado: Partial<ReturnType<typeof interpretarExercicio>> | null) {
  const obtido = interpretarExercicio(frase);
  let ok: boolean;

  if (esperado === null) {
    ok = obtido === null;
  } else if (!obtido) {
    ok = false;
  } else {
    ok = Object.entries(esperado).every(
      ([chave, valor]) => (obtido as unknown as Record<string, unknown>)[chave] === valor,
    );
  }

  if (!ok) falhas++;
  const resumo = obtido ? descreverExercicio(obtido) : 'null';
  console.log(`${ok ? 'OK  ' : 'ERRO'} "${frase}"`.padEnd(52) + ` -> ${resumo}`);
}

console.log('--- o jeito mais comum de falar ---');
eq('supino reto 4 séries de 12', { nome: 'Supino reto', series: 4, reps: '12' });
eq('agachamento 3 de 15', { nome: 'Agachamento', series: 3, reps: '15' });
eq('rosca direta 4x10', { nome: 'Rosca direta', series: 4, reps: '10' });
eq('leg press 3 por 20', { nome: 'Leg press', series: 3, reps: '20' });

console.log('\n--- com carga ---');
eq('agachamento 3 de 15 com 40 quilos', { nome: 'Agachamento', series: 3, reps: '15', peso: 40 });
eq('supino 4 de 10 com 60 kg', { nome: 'Supino', series: 4, reps: '10', peso: 60 });
eq('rosca martelo 3 de 12 com 12,5 kg', { nome: 'Rosca martelo', peso: 12.5 });

console.log('\n--- faixa de repetição ---');
eq('remada curvada 4 séries de 10 a 12', { nome: 'Remada curvada', series: 4, reps: '10-12' });
eq('crucifixo 3 de 12 ate 15', { nome: 'Crucifixo', series: 3, reps: '12-15' });

console.log('\n--- por extenso, que é como se fala ---');
eq('supino inclinado quatro séries de doze', { nome: 'Supino inclinado', series: 4, reps: '12' });
eq('tríceps corda três de quinze', { nome: 'Tríceps corda', series: 3, reps: '15' });

console.log('\n--- com verbo na frente ---');
eq('adicionar panturrilha 4 de 20', { nome: 'Panturrilha', series: 4, reps: '20' });
eq('coloca abdominal 3 de 20', { nome: 'Abdominal', series: 3, reps: '20' });
eq('quero barra fixa 4 séries', { nome: 'Barra fixa', series: 4, reps: '10-12' });

console.log('\n--- remover ---');
eq('remover supino', { nome: 'Supino', remover: true });
eq('tira a rosca direta', { nome: 'Rosca direta', remover: true });
eq('apaga leg press', { nome: 'Leg press', remover: true });

console.log('\n--- só o nome: séries e repetições caem no padrão ---');
eq('elevação lateral', { nome: 'Elevação lateral', series: 3, reps: '10-12' });

console.log('\n--- o que não dá pra entender ---');
eq('', null);
eq('adicionar', null);
eq('4 séries de 12', null); // sem nome nenhum não vira exercício

console.log('\n--- traz a animação do catálogo quando reconhece ---');
{
  const comGif = interpretarExercicio('supino reto 4 de 10');
  const ok = !!comGif?.exerciseId && !!comGif?.gif;
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} supino encontrou animação -> ${comGif?.exerciseId ?? 'nenhuma'}`);

  const semGif = interpretarExercicio('exercicio inventado 3 de 10');
  const ok2 = semGif?.exerciseId === null;
  if (!ok2) falhas++;
  console.log(`${ok2 ? 'OK  ' : 'ERRO'} nome inventado fica sem animação, e o exercício vale igual`);
}

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

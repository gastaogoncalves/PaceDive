import type { Paleta } from './paletas';

// As cores por CATEGORIA, tiradas da paleta ativa.
//
// Isto era uma tabela de literais, copiada dos valores do tema escuro, e o
// problema só apareceu quando o tema claro virou branco de verdade: um verde
// #5FC98F ou um laranja #F0A15C sobre fundo branco dá menos de 2:1 — a
// bolinha da categoria simplesmente sumia. Eram cores escolhidas para um
// fundo escuro, aplicadas a qualquer fundo.
//
// Agora vêm da paleta ativa, que já tem uma versão de cada cor de identidade
// medida no seu próprio tema. Não é refinamento: é a diferença entre ver e não
// ver a marcação da categoria.
//
// O módulo também exportava `colors` — a paleta inteira como constante —, o
// atalho que fazia telas ficarem presas no tema escuro. Foi embora junto.

export const catColor = (colors: Paleta): Record<string, string> => ({
  trabalho: colors.blue,
  faculdade: colors.violet,
  pessoal: colors.green,
  academia: colors.orange,
});

export const eventColor = (colors: Paleta): Record<string, string> => ({
  reuniao: colors.blue,
  prova: colors.danger,
  entrega: colors.orange,
  faculdade: colors.violet,
  trabalho: colors.blue,
  pessoal: colors.green,
});

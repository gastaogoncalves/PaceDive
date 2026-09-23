// A COR DO PROJETO.
//
// É aqui que se troca a cara do app — uma linha. Tudo o mais é derivado: não
// existe cor escrita à mão em tela nenhuma, e ninguém escolhe cor pela
// interface. Cor é decisão de projeto.

/**
 * O laranja da MARCA — a cor da logo.
 *
 * A logo é uma imagem e não é pintada por aqui: identidade não acompanha tema.
 * Esta constante existe pra que a cor do app possa APONTAR pra ela.
 */
export const COR_DA_MARCA = '#F2701C';

/**
 * A cor do APP: botões, links, seleção, destaque, e o matiz de todas as
 * superfícies e textos.
 *
 * Trocar esta linha retinge os dois temas inteiros, e o contraste é refeito e
 * conferido sozinho — `construirFamilia` empurra cada tom até passar em WCAG
 * 2.2. Não é preciso mexer em mais nada, nem refazer a auditoria à mão.
 *
 * O tom aplicado NÃO é este literal: a luminosidade vem do tema (`tonal.ts`),
 * porque a mesma cor precisa de tratamento diferente em cada fundo. Daqui sai
 * o matiz e a saturação. No escuro vira #F29A5F, um laranja claro que não
 * ofusca; no claro vira terracota, porque cor quente só alcança 4,5:1 sobre
 * branco lá embaixo na luminosidade — laranja claro sobre branco não existe
 * como cor de texto.
 */
export const COR_DO_APP = COR_DA_MARCA;

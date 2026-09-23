// A COR DO PROJETO.
//
// É aqui que se troca a cara do app — uma linha. Tudo o mais é derivado: não
// existe cor escrita à mão em tela nenhuma.

/**
 * A cor do APP: botões, links, seleção, destaque, e o matiz de todas as
 * superfícies e textos.
 *
 * Trocar esta linha retinge os dois temas inteiros, e o contraste é refeito e
 * conferido sozinho — `construirFamilia` empurra cada tom até passar em WCAG
 * 2.2. Não é preciso mexer em mais nada, nem refazer a auditoria à mão.
 *
 * A pessoa também pode escolher a dela em Perfil › aparência; esta é a que
 * vale pra quem nunca escolheu.
 */
export const COR_DO_APP = '#AE8FEC';

/**
 * O laranja da MARCA.
 *
 * Não é usado pra pintar o app — a logo é uma imagem, e identidade não
 * acompanha tema. Fica registrado aqui pra quando quisermos unificar as duas
 * coisas: basta `COR_DO_APP = COR_DA_MARCA`, e o app inteiro vira laranja com
 * o contraste refeito sozinho.
 */
export const COR_DA_MARCA = '#F2701C';

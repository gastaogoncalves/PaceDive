/**
 * Lê um valor em dinheiro digitado à mão, aceitando vírgula OU ponto.
 *
 * A versão anterior fazia `replace(/\./g, '').replace(',', '.')` — ou seja,
 * apagava todo ponto como se fosse separador de milhar. Isso quebra feio:
 * quem digita "155.69" (e no Android o teclado numérico muitas vezes só
 * oferece o ponto) recebia 15569. Cem vezes mais, sem aviso nenhum, num app
 * que registra salário e patrimônio.
 *
 * As regras abaixo cobrem o que gente de verdade digita:
 *
 *   "155,69"     -> 155.69    vírgula é decimal
 *   "155.69"     -> 155.69    ponto com 1 ou 2 casas é decimal
 *   "1.234,56"   -> 1234.56   ponto milhar, vírgula decimal
 *   "1,234.56"   -> 1234.56   convenção inglesa: o último separador decide
 *   "1.500"      -> 1500      ponto com 3 casas é milhar (convenção daqui)
 *   "1.234.567"  -> 1234567   vários pontos são sempre milhar
 *   "R$ 1.200,00"-> 1200      símbolo e espaço são ignorados
 *
 * "1.500" é o único caso genuinamente ambíguo — poderia ser mil e quinhentos
 * ou um e meio. Escolhi milhar porque é a convenção de quem escreve em
 * português, que é quem usa este app.
 */
export function paraNumero(texto: string): number {
  const limpo = String(texto ?? '').replace(/[^\d.,-]/g, '');
  if (!limpo) return NaN;

  const ultimaVirgula = limpo.lastIndexOf(',');
  const ultimoPonto = limpo.lastIndexOf('.');

  let decimal = -1;

  if (ultimaVirgula >= 0 && ultimoPonto >= 0) {
    // Os dois aparecem: o que vem por último é o decimal, o outro é milhar.
    decimal = Math.max(ultimaVirgula, ultimoPonto);
  } else if (ultimaVirgula >= 0) {
    decimal = ultimaVirgula;
  } else if (ultimoPonto >= 0) {
    const casas = limpo.length - ultimoPonto - 1;
    const pontos = limpo.split('.').length - 1;
    // Um ponto só, com 1 ou 2 casas depois: é decimal. Com 3, é milhar.
    if (pontos === 1 && casas > 0 && casas <= 2) decimal = ultimoPonto;
  }

  const inteiro =
    decimal >= 0
      ? limpo.slice(0, decimal).replace(/[.,]/g, '') + '.' + limpo.slice(decimal + 1).replace(/[.,]/g, '')
      : limpo.replace(/[.,]/g, '');

  const n = parseFloat(inteiro);
  return Number.isFinite(n) ? n : NaN;
}

/**
 * Deixa o texto do campo pronto pra edição: vírgula como separador decimal,
 * que é o que se espera ver escrito em português.
 */
export function paraCampo(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) return '';
  return String(valor).replace('.', ',');
}

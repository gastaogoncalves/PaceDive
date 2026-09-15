// Parser da página de consulta da NFC-e (SEFAZ).
//
// Escrito contra o HTML REAL de um cupom da SEFAZ-SP, não contra suposição.
// A estrutura é estável porque é gerada por XSLT a partir do XML fiscal:
//
//   <table id="tabResult">
//     <tr id="Item + N">
//       <td>
//         <span class="txtTit">DESCRICAO</span>
//         <span class="RCod">(Código: 15621)</span>
//         <span class="Rqtd"><strong>Qtde.:</strong>1</span>
//         <span class="RUN"><strong>UN: </strong>Un</span>
//         <span class="RvlUnit"><strong>Vl. Unit.:</strong>4,09</span>
//       </td>
//       <td><span class="valor">4,09</span></td>
//     </tr>
//   </table>
//
// Mora no servidor de propósito: quando a SEFAZ mudar o layout, conserto aqui
// e todo mundo pega — sem instalar app novo.

export interface ItemNota {
  descricao: string;
  codigo: string | null;
  quantidade: number;
  unidade: string;
  valorUnitario: number;
  valorTotal: number;
}

export interface NotaFiscal {
  estabelecimento: string | null;
  cnpj: string | null;
  endereco: string | null;
  itens: ItemNota[];
  /** Data da compra em ISO (AAAA-MM-DD), da emissão da nota. */
  dataEmissao: string | null;
  total: number | null;
  formaPagamento: string | null;
}

/** "1.234,56" -> 1234.56 */
function numeroBR(s: string | undefined | null): number {
  if (!s) return 0;
  const limpo = s.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
  const n = parseFloat(limpo);
  return Number.isFinite(n) ? n : 0;
}

/** Tira tags, normaliza entidades e colapsa espaço. */
function texto(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Conteúdo do primeiro `<span class="X">` dentro de um trecho. */
function span(html: string, classe: string): string | null {
  const m = html.match(new RegExp(`<span[^>]*class="[^"]*\\b${classe}\\b[^"]*"[^>]*>([\\s\\S]*?)</span>`, 'i'));
  return m ? texto(m[1]) : null;
}

export function parsearNota(html: string): NotaFiscal {
  // Cada item é uma <tr> da tabela de resultado. O id vem como "Item + 1",
  // então casamos pela tabela e quebramos em linhas.
  const tabela = html.match(/<table[^>]*id="tabResult"[\s\S]*?<\/table>/i)?.[0] ?? '';
  const linhas = tabela.match(/<tr[\s\S]*?<\/tr>/gi) ?? [];

  const itens: ItemNota[] = [];
  for (const linha of linhas) {
    const descricao = span(linha, 'txtTit');
    if (!descricao) continue; // linha de cabeçalho ou vazia

    const qtdBruta = span(linha, 'Rqtd')?.replace(/qtde\.?:?/i, '') ?? '';
    const unidade = span(linha, 'RUN')?.replace(/un:?/i, '').trim() || 'un';
    const unitBruto = span(linha, 'RvlUnit')?.replace(/vl\.?\s*unit\.?:?/i, '') ?? '';
    const totalBruto = span(linha, 'valor') ?? '';
    const codigo = span(linha, 'RCod')?.match(/(\d+)/)?.[1] ?? null;

    const quantidade = numeroBR(qtdBruta) || 1;
    const valorUnitario = numeroBR(unitBruto);
    const valorTotal = numeroBR(totalBruto) || valorUnitario * quantidade;

    itens.push({ descricao, codigo, quantidade, unidade, valorUnitario, valorTotal });
  }

  const estabelecimento = html.match(/id="u20"[^>]*>([\s\S]*?)<\/div>/i);
  const cnpj = html.match(/CNPJ:\s*([\d./-]{14,20})/i);
  const endereco = html.match(/CNPJ:[\s\S]*?<\/div>\s*<div class="text">([\s\S]*?)<\/div>/i);

  // Ancorado em "Emissão": a página também traz um "Data/Hora" que é a hora da
  // CONSULTA, não da compra — pegar o primeiro dd/mm/aaaa da página daria a
  // data errada pra toda nota consultada dias depois.
  const emissao = html.match(/Emiss[^<]*?:?\s*<\/strong>\s*(\d{2})\/(\d{2})\/(\d{4})/i);

  // "Valor a pagar R$:" seguido do span com a classe txtMax
  const total = html.match(/Valor a pagar[\s\S]{0,200}?class="[^"]*txtMax[^"]*"[^>]*>([\s\S]*?)<\/span>/i);

  // A forma de pagamento é o <label class="tx"> logo depois de "Forma de pagamento"
  const forma = html.match(/Forma de pagamento[\s\S]*?<label class="tx">([\s\S]*?)<\/label>/i);

  return {
    estabelecimento: estabelecimento ? texto(estabelecimento[1]) : null,
    cnpj: cnpj ? cnpj[1].replace(/\D/g, '') : null,
    endereco: endereco ? texto(endereco[1]).replace(/\s*,\s*,/g, ',').replace(/\s*,\s*$/, '') : null,
    itens,
    dataEmissao: emissao ? `${emissao[3]}-${emissao[2]}-${emissao[1]}` : null,
    total: total ? numeroBR(total[1]) : null,
    formaPagamento: forma ? texto(forma[1]) : null,
  };
}

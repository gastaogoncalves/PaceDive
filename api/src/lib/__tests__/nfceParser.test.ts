import { parsearNota } from '../nfceParser';
import { existsSync, readFileSync } from 'fs';

// A nota é real (compra do dono) — dado pessoal, fica fora do git. Aponte
// NFCE_NOTA pro HTML salvo da SEFAZ; sem ela o teste pula em vez de falhar.
const ARQUIVO = process.env.NFCE_NOTA;
if (!ARQUIVO || !existsSync(ARQUIVO)) {
  console.log('PULADO: defina NFCE_NOTA com o caminho de uma nota real salva');
  process.exit(0);
}
const bytes = readFileSync(ARQUIVO);
// a SEFAZ-SP declara UTF-8 no Content-Type; conferido nos bytes
const html = new TextDecoder('utf-8').decode(bytes);

const n = parsearNota(html);
let falhas = 0;
const eq = (rot: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${rot.padEnd(28)} ${JSON.stringify(got)}${ok ? '' : ' != ' + JSON.stringify(want)}`);
};

eq('estabelecimento', n.estabelecimento, 'IRMAOS MUFFATO E CIA LTDA');
eq('cnpj', n.cnpj, '76430438013907');
eq('qtd de itens', n.itens.length, 1);
eq('descricao', n.itens[0].descricao, 'REF SPRITE 350ML');
eq('codigo', n.itens[0].codigo, '15621');
eq('quantidade', n.itens[0].quantidade, 1);
eq('unidade', n.itens[0].unidade, 'Un');
eq('valor unitario', n.itens[0].valorUnitario, 4.09);
eq('valor total do item', n.itens[0].valorTotal, 4.09);
eq('total da nota', n.total, 4.09);

console.log('\nendereco:', n.endereco);
eq('forma de pagamento', n.formaPagamento, 'Cartão de Débito');
console.log(`\n${falhas === 0 ? 'TODOS OS CAMPOS CONFEREM COM O CUPOM' : falhas + ' FALHAS'}`);
process.exit(falhas === 0 ? 0 : 1);

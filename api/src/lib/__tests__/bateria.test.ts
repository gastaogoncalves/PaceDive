// Bateria do dono (01/10/2026), lado do servidor: categoria do gasto, frases
// faladas até a categoria (voz → nome → categoria), notificações do Nubank e
// nomes de produto da nota fiscal.

import { classificar, type Categoria } from '../classificador';
import { lerNotificacao } from '../notificacaoBanco';
import { entenderProduto } from '../produto';
import { interpretar } from '../../../../mobile/src/lib/comandoVoz';

let falhas = 0;
let total = 0;
const confere = (secao: string, entrada: string, obtido: unknown, esperado: unknown) => {
  total++;
  if (JSON.stringify(obtido) !== JSON.stringify(esperado)) {
    falhas++;
    console.log(`ERRO [${secao}] ${JSON.stringify(entrada)}  esperado=${JSON.stringify(esperado)} obtido=${JSON.stringify(obtido)}`);
  }
};

// ------------------------------------------------ 15–19. categoria pelo nome
const CATEGORIAS: [Categoria | null, string[]][] = [
  ['mercado', ['Mercado', 'mercado', 'supermercado', 'Carrefour', 'Assaí', 'Atacadão', 'hortifruti', 'feira', 'sacolão',
    'compras do mês', 'compras do mercado', 'arroz', 'feijão', 'carne', 'leite',
    // erros de digitação
    'mercdo', 'supermecado', 'carrefur']],
  ['alimentacao', ['iFood', 'Rappi', "McDonald's", 'McDonalds', 'padaria', 'restaurante', 'pizzaria', 'pizza', '2x Pizza',
    'lanchonete', 'lanche', 'açaí', 'hambúrguer', 'hamburger', 'sushi', 'delivery', 'ifood restaurante', 'almoço', 'jantar',
    'Uber Eats', 'ifod']],
  ['transporte', ['Uber', '99', '99 táxi', 'posto', 'gasolina', 'combustível', 'etanol', 'álcool', 'diesel', 'Ipiranga',
    'Shell', 'estacionamento', 'pedágio', 'Suhai', 'seguro do carro', 'ônibus', 'metrô',
    // decisão: capacete é equipamento da moto
    'capacete']],
  ['assinatura', ['Amazon Prime', 'Prime Video', 'YouTube Premium', 'Google Play', 'Spotify', 'Netflix']],
  ['servicos', ['Mercado Livre', 'Mercado Pago', 'Apple Store', 'Amazon']],
  ['saude', ['farmácia', 'drogaria', 'Droga Raia', 'Raia', 'Drogasil', 'hospital', 'clínica', 'laboratório', 'dentista',
    'dentista odontologia', 'odonto', 'consulta', 'exame', 'remédio', 'medicamento', 'consultório', 'clínica odontológica']],
  ['casa', ['Leroy Merlin', 'aluguel', 'condomínio', 'condominio', 'Enel', 'Sabesp', 'Vivo Fibra', 'internet', 'energia',
    'luz', 'água', 'conta de luz', 'conta de água', 'conta de energia', 'gás']],
  ['vestuario', ['Renner', 'Zara', 'Nike', 'Centauro', 'Netshoes', 'tênis', '2x Tênis', 'sapato', 'camiseta', 'camisa', 'calça',
    'bermuda', 'roupa']],
  // Sem categoria certa: melhor admitir do que chutar.
  [null, ['Gasto', 'Entrada', 'Computador', 'Celular', 'Água de coco', 'Presente']],
];
for (const [cat, nomes] of CATEGORIAS) for (const n of nomes) confere('categoria', n, classificar(n).categoria, cat);

// ------------------------------------------- frase falada → nome → categoria
const FRASES: [string, string, Categoria | null][] = [
  ['gastei 50 na gasolina', 'Gasolina', 'transporte'],
  ['gastei 50 na pizza', 'Pizza', 'alimentacao'],
  ['gastei 500 no capacete', 'Capacete', 'transporte'],
  ['paguei 150 de luz', 'Luz', 'casa'],
  ['paguei 80 de água', 'Água', 'casa'],
  ['paguei 120 da conta de energia', 'Conta de energia', 'casa'],
  ['paguei 100 da minha internet', 'Internet', 'casa'],
  ['paguei 200 no dentista', 'Dentista', 'saude'],
  ['paguei 200 no consultório', 'Consultório', 'saude'],
  ['paguei 200 na clínica odontológica', 'Clínica odontológica', 'saude'],
  ['paguei 200 no odonto', 'Odonto', 'saude'],
  ['comprei um tênis por 299', 'Tênis', 'vestuario'],
  ['comprei um sapato por 150', 'Sapato', 'vestuario'],
  ['comprei uma camiseta por 60', 'Camiseta', 'vestuario'],
  ['comprei na Amazon Prime por 15', 'Amazon Prime', 'assinatura'],
  ['paguei 80 no Mercado Livre', 'Mercado Livre', 'servicos'],
  ['paguei 30 pelo Mercado Pago', 'Mercado Pago', 'servicos'],
  ['comprei 45 no iFood', 'iFood', 'alimentacao'],
  ['assinei Prime Video por 20', 'Prime Video', 'assinatura'],
  ['paguei 25 do YouTube Premium', 'YouTube Premium', 'assinatura'],
  ['gastei 30 no Uber Eats', 'Uber Eats', 'alimentacao'],
  ['gastei 50 no mercdo', 'Mercdo', 'mercado'],
  ['gastei 50 no supermecado', 'Supermecado', 'mercado'],
  ['paguei 30 no ifod', 'Ifod', 'alimentacao'],
  ['gastei 100 no carrefur', 'Carrefur', 'mercado'],
  ['gastei 70 no restaurante', 'Restaurante', 'alimentacao'],
  ['comprei 2 pizzas por 90', '2x Pizza', 'alimentacao'],
];
for (const [frase, nome, cat] of FRASES) {
  const i = interpretar(frase);
  const desc = i && 'desc' in i ? i.desc : null;
  confere('frase', frase, [desc, desc ? classificar(desc).categoria : null], [nome, cat]);
}

// ------------------------------------------------------- 20. Nubank
type L = ReturnType<typeof lerNotificacao>;
const gasto = (valor: number, descricao: string, cartao?: string): L => ({
  tipo: 'gasto',
  valor,
  descricao,
  meio: 'credito',
  ...(cartao ? { cartao } : {}),
});
const NUBANK: [string, string, L][] = [
  ['Compra no crédito aprovada', 'Compra de R$ 180,57 APROVADA em SUHAI SEGURO*Suhai Seg para o cartão com final 2711.', gasto(180.57, 'Suhai Seguro', '2711')],
  ['Compra no crédito aprovada', 'Compra de R$ 50,00 APROVADA em CARREFOUR para o cartão com final 1234.', gasto(50, 'Carrefour', '1234')],
  ['Compra no crédito aprovada', 'Compra de R$ 99,90 APROVADA em IFOOD para o cartão com final 1234.', gasto(99.9, 'Ifood', '1234')],
  ['Compra no crédito aprovada', 'Compra de R$ 1.299,90 APROVADA em AMAZON para o cartão com final 1234.', gasto(1299.9, 'Amazon', '1234')],
  ['Compra no crédito aprovada', 'Compra de R$ 20,00 APROVADA em UBER para o cartão com final 1234.', gasto(20, 'Uber', '1234')],
  ['', 'Compra de R$ 50 aprovada em CARREFOUR para o cartão com final 1234.', gasto(50, 'Carrefour', '1234')],
  ['', 'Compra de R$ 50,00 APROVADA em CARREFOUR no cartão final 1234.', gasto(50, 'Carrefour', '1234')],
  ['', 'Compra de R$ 50,00 aprovada em CARREFOUR.', gasto(50, 'Carrefour')],
  // Não é gasto — nunca pode virar lançamento.
  ['Cartão verificado', '', { tipo: 'ignorar', motivo: 'verificação de cartão' }],
  ['Seu cartão foi verificado', '', { tipo: 'ignorar', motivo: 'verificação de cartão' }],
  ['Cartão verificado com sucesso', '', { tipo: 'ignorar', motivo: 'verificação de cartão' }],
  ['Seu cartão foi adicionado', '', { tipo: 'ignorar', motivo: 'cartão adicionado' }],
  ['Compra cancelada', '', { tipo: 'ignorar', motivo: 'compra não aprovada' }],
  ['Compra recusada', '', { tipo: 'ignorar', motivo: 'compra não aprovada' }],
  ['Compra não aprovada', '', { tipo: 'ignorar', motivo: 'compra não aprovada' }],
  ['', 'Compra de R$ 100,00 CANCELADA em AMAZON para o cartão com final 1234.', { tipo: 'ignorar', motivo: 'compra não aprovada' }],
  ['', 'Compra de R$ 100,00 RECUSADA em AMAZON para o cartão com final 1234.', { tipo: 'ignorar', motivo: 'compra não aprovada' }],
  // Pix: sem print real ainda — o que não for claro não vira lançamento.
  ['Pix agendado', '', null],
  ['Pix devolvido', '', null],
  ['Pix cancelado', '', null],
  ['Pix recusado', '', null],
];
for (const [t, x, e] of NUBANK) confere('nubank', `${t} | ${x}`, lerNotificacao(t, x), e);

// Pix (palpites): só mostra o que sai hoje — o dono decide com print real.
console.log('\n--- Pix (sem print real: só pra ver) ---');
for (const x of [
  'Pix recebido de João no valor de R$ 100,00', 'Você recebeu um Pix de R$ 150,00', 'Pix de R$ 200,00 recebido',
  'Recebimento Pix R$ 500,00', 'Pix enviado de R$ 100,00', 'Você enviou um Pix de R$ 80,00', 'Pix realizado de R$ 50,00',
  'Transferência Pix de R$ 200,00',
]) console.log(`  ${x.padEnd(46)} -> ${JSON.stringify(lerNotificacao('', x))}`);

// ------------------------------------------------------- 22. nota fiscal
const LEITE_INTEGRAL = entenderProduto('LEITE ITALAC INT 1L').cluster;
const MESMO_LEITE = ['LEITE ITALAC INTEGRAL 1L', 'ITALAC LEITE INTEGRAL 1L', 'LEITE INTEGRAL ITALAC 1L', 'LEITE NINHO INT 1L'];
for (const d of MESMO_LEITE) confere('produto', d, entenderProduto(d).cluster, LEITE_INTEGRAL);
confere('produto', 'LEITE ITALAC DESN 1L (outro grupo)', entenderProduto('LEITE ITALAC DESN 1L').cluster === LEITE_INTEGRAL, false);
confere('produto', 'LEITE ITALAC INT 1L CX 12', entenderProduto('LEITE ITALAC INT 1L CX 12').cluster, LEITE_INTEGRAL);
confere('produto', 'BISC MARILAN x PIRAQUE MAIZENA 350G', entenderProduto('BISC MARILAN MAIZENA 350G').cluster, entenderProduto('BISC PIRAQUE MAIZENA 350G').cluster);
console.log('\n--- produtos ---');
for (const d of ['LEITE ITALAC INT 1L', 'LEITE ITALAC INT 1L CX 12', 'LEITE ITALAC DESN 1L', 'LEITE NINHO INT 1L', 'BISC MARILAN MAIZENA 350G',
  'BISC PIRAQUE MAIZENA 350G', 'REFR COCA COLA 2L', 'REFR GUARANA ANT 2L', 'ARROZ TIO JOAO 5KG', 'FEIJAO CAMIL CARIOCA 1KG',
  'ACUCAR UNIÃO 1KG', 'CAFE PILAO 500G', 'ITALAC INT 1L']) {
  const p = entenderProduto(d);
  console.log(`  ${d.padEnd(28)} -> ${p.categoria}/${p.marca}/${p.cluster}`);
}

console.log(`\nbateria (servidor): ${total - falhas}/${total} certos`);
if (falhas) process.exit(1);

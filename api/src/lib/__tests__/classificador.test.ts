import { classificar, normalizar, CATEGORIA_LABEL, type Categoria } from '../classificador';

// Nomes no formato que o extrato do Nubank realmente traz: caixa alta, sem
// acento, prefixo de adquirente, sufixo de cidade/UF.
const CASOS: [string, Categoria | null][] = [
  ['IFD*IFOOD                    SAO PAULO/SP', 'alimentacao'],
  ['PAG*PadariaSaoJorge', 'alimentacao'],
  ['MC DONALDS - OSASCO/SP', 'alimentacao'],
  ['Restaurante Do Ze', 'alimentacao'],
  ['PAO DE ACUCAR 1234', 'mercado'],
  ['ASSAI ATACADISTA', 'mercado'],
  ['CARREFOUR BAIRRO', 'mercado'],
  ['UBER *TRIP', 'transporte'],
  ['99APP *99APP', 'transporte'],
  ['POSTO IPIRANGA LTDA', 'transporte'],
  ['ESTAPAR ESTACIONAMENTO', 'transporte'],
  ['SUHAI SEGURO*Suhai Seg', 'transporte'],   // notificação do Nubank (seguro da moto/carro)
  ['AUTO POSTO VOVO RAPHA', 'transporte'],
  ['Wellhub Giovanna Gumie', 'academia'],
  ['DROGASIL 456', 'saude'],
  ['DROGA RAIA FILIAL', 'saude'],
  ['LABORATORIO FLEURY', 'saude'],
  ['WELLHUB BRASIL', 'academia'],
  ['SMART FIT ESCOLA', 'academia'],
  ['GROWTH SUPPLEMENTS', 'academia'],
  ['SPOTIFY', 'assinatura'],
  ['NETFLIX.COM', 'assinatura'],
  ['ANTHROPIC CLAUDE', 'assinatura'],
  ['APPLE.COM/BILL', 'assinatura'],
  ['UDEMY ONLINE COURSES', 'educacao'],
  ['LIVRARIA CULTURA', 'educacao'],
  ['CINEMARK BRASIL', 'lazer'],
  ['STEAM GAMES', 'lazer'],
  ['LEROY MERLIN', 'casa'],
  ['ENEL DISTRIBUICAO SP', 'casa'],
  ['RENNER FILIAL 88', 'vestuario'],
  ['CENTAURO ESPORTES', 'vestuario'],
  ['MERCADO LIVRE*COMPRA', 'servicos'],   // armadilha: contem "MERCADO"
  ['SHOPEE *PEDIDO', 'servicos'],
  ['TRANSFERENCIA RECEBIDA', null],        // tem que admitir que nao sabe
  ['ZZZ COMERCIO LTDA', null],
];

let ok = 0, erro = 0;
const falhas: string[] = [];

for (const [nome, esperado] of CASOS) {
  const r = classificar(nome);
  const acertou = r.categoria === esperado;
  if (acertou) ok++;
  else erro++;
  if (!acertou) falhas.push(`  ${nome}\n     esperado=${esperado}  obtido=${r.categoria}`);
  const marca = acertou ? 'OK  ' : 'ERRO';
  const cat = r.categoria ? CATEGORIA_LABEL[r.categoria] : '(nao sei)';
  console.log(`${marca} ${nome.slice(0, 34).padEnd(36)} -> ${cat}`);
}

console.log('\n--- normalizacao ---');
for (const n of ['IFD*IFOOD                    SAO PAULO/SP', 'PAG*Café Três Corações - CAMPINAS/SP']) {
  console.log(`  ${JSON.stringify(n)}\n   -> ${JSON.stringify(normalizar(n))}`);
}

console.log(`\nacertos ${ok}/${CASOS.length} (${((ok / CASOS.length) * 100).toFixed(0)}%)`);
if (falhas.length) { console.log('\nFALHAS:'); falhas.forEach(f => console.log(f)); }
process.exit(erro === 0 ? 0 : 1);

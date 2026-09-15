import { chaveValida, digitoVerificador, extrairChave, lerChave } from '../nfce';

let falhas = 0;
const eq = (rot: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${rot.padEnd(46)} ${JSON.stringify(got)}${ok ? '' : ' != ' + JSON.stringify(want)}`);
};

// Os 41 primeiros digitos vieram do cupom do Gastao (SP, set/2026, serie 31,
// nota 36996). Os 2 ultimos de cNF nao apareceram na foto, entao o teste
// fecha a chave com um par qualquer e confere que o DV calculado bate.
const PREFIXO = '35260976430438013907650310000369961031542';

console.log('--- digito verificador ---');
const base43 = (PREFIXO + '00').slice(0, 43);
const dv = digitoVerificador(base43);
eq('DV calculado esta entre 0 e 9', dv >= 0 && dv <= 9, true);
eq('chave fechada com o DV calculado e valida', chaveValida(base43 + dv), true);
eq('chave com DV errado e rejeitada', chaveValida(base43 + ((dv + 1) % 10)), false);

console.log('\n--- campos da chave ---');
const c = lerChave(base43 + dv)!;
eq('UF', c.uf, 'SP');
eq('ano', c.ano, 2026);
eq('mes', c.mes, 9);
eq('modelo (65 = NFC-e)', c.modelo, '65');
eq('serie (cupom diz 31)', c.serie, 31);
eq('numero (cupom diz 36996)', c.numero, 36996);
eq('CNPJ', c.cnpj, '76430438013907');

console.log('\n--- extracao do conteudo do QR ---');
const CHAVE = base43 + dv;
eq('URL com ?p=chave|versao|...', extrairChave(`https://www.nfce.fazenda.sp.gov.br/qrcode?p=${CHAVE}|2|1|1|ABC123`)?.chave, CHAVE);
eq('URL com chNFe=', extrairChave(`https://exemplo.gov.br/consulta?chNFe=${CHAVE}&tpAmb=1`)?.chave, CHAVE);
eq('so os 44 digitos', extrairChave(CHAVE)?.chave, CHAVE);
eq('digitos com espacos', extrairChave(CHAVE.replace(/(\d{4})/g, '$1 '))?.chave, CHAVE);
eq('QR que nao e nota fiscal', extrairChave('https://google.com'), null);
eq('texto solto', extrairChave('oi tudo bem'), null);
eq('44 digitos com DV errado', extrairChave(base43 + ((dv + 1) % 10)), null);

console.log(`\n${falhas === 0 ? 'TODOS OS TESTES PASSARAM' : falhas + ' FALHAS'}`);
process.exit(falhas === 0 ? 0 : 1);

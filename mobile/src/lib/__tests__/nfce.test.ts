import { chaveValida, digitoVerificador, extrairChave, lerChave, urlConsulta } from '../nfce';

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

console.log('\n--- QR versao 3 e chave digitada (Pao de Acucar, out/2026) ---');
// Cupom real do dono: o QR estava borrado e a camera nao leu. O QR (v3) e so
// chave|3|ambiente, sem hash — entao a chave digitada basta pra consultar.
const QR_V3 = 'https://www.nfce.fazenda.sp.gov.br/qrcode?p=35261047508411282976651030001928051674984520|3|1';
const REAL = '35261047508411282976651030001928051674984520';
const v3 = extrairChave(QR_V3)!;
eq('QR v3: chave', v3.chave, REAL);
eq('QR v3: serie 103, nota 192805', [v3.serie, v3.numero], [103, 192805]);
eq('emitida com a SEFAZ no ar', v3.tipoEmissao, 1);
eq('QR com URL: consulta pela propria URL', urlConsulta(QR_V3, v3), QR_V3);
const digitada = REAL.replace(/(\d{4})/g, '$1 ').trim();
eq('chave digitada vira o QR v3', urlConsulta(digitada, extrairChave(digitada)!), QR_V3);
const contingencia = lerChave(REAL.slice(0, 34) + '9' + REAL.slice(35, 43) + digitoVerificador(REAL.slice(0, 34) + '9' + REAL.slice(35, 43)))!;
eq('contingencia: so pelo QR', urlConsulta(contingencia.chave, contingencia), null);

console.log(`\n${falhas === 0 ? 'TODOS OS TESTES PASSARAM' : falhas + ' FALHAS'}`);
process.exit(falhas === 0 ? 0 : 1);

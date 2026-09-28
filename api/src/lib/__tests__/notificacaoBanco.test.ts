import { lerNotificacao, nomeLegivel } from '../notificacaoBanco';

// Os textos de cima são os do print do dono (notificações reais do Nubank).
// Os de Pix/débito são palpites: servem pra garantir que o palpite é
// CAUTELOSO — na dúvida, "não sei ler" (null), nunca um lançamento errado.

const falhas: string[] = [];
const conferir = (ok: boolean, msg: string) => {
  if (!ok) falhas.push(msg);
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${msg}`);
};
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

console.log('--- do print ---');
conferir(
  igual(
    lerNotificacao('Compra no crédito aprovada', 'Compra de R$ 180,57 APROVADA em SUHAI SEGURO*Suhai Seg para o cartão com final 2711.'),
    { tipo: 'gasto', valor: 180.57, descricao: 'Suhai Seguro', meio: 'credito', cartao: '2711' },
  ),
  'crédito: Suhai Seguro R$ 180,57, cartão 2711',
);
conferir(
  igual(
    lerNotificacao('Compra no crédito aprovada', 'Compra de R$ 49,32 APROVADA em AUTO POSTO VOVO RAPHA para o cartão com final 6041.'),
    { tipo: 'gasto', valor: 49.32, descricao: 'Auto Posto Vovo Rapha', meio: 'credito', cartao: '6041' },
  ),
  'crédito: Auto Posto Vovo Rapha R$ 49,32',
);
conferir(
  igual(
    lerNotificacao('Compra no crédito aprovada', 'Compra de R$ 89,99 APROVADA em Wellhub Giovanna Gumie para o cartão com final 6041.'),
    { tipo: 'gasto', valor: 89.99, descricao: 'Wellhub Giovanna Gumie', meio: 'credito', cartao: '6041' },
  ),
  'crédito: Wellhub Giovanna Gumie R$ 89,99 (nome misto fica como está)',
);
conferir(
  lerNotificacao(
    'Cartão verificado',
    'SEG *ZeroAuth acabou de verificar se o seu cartão com final 2711 está ativo e confirmamos que está tudo certo.',
  )?.tipo === 'ignorar',
  'cartão verificado: ignorada (não é gasto)',
);
conferir(
  lerNotificacao('NuCel: 10GB por R$ 30/mês', 'Garanta sua oferta exclusiva direto no app do Nu. Preço fixo, sem pegadinhas e sem letrinhas miúdas.') === null,
  'propaganda com R$ no título: NÃO vira gasto (vai pra "não consegui ler")',
);

console.log('\n--- valores ---');
const mil = lerNotificacao('Compra no crédito aprovada', 'Compra de R$ 1.234,56 APROVADA em LOJA X para o cartão com final 1111.');
conferir(mil?.tipo === 'gasto' && mil.valor === 1234.56, 'ponto de milhar: R$ 1.234,56');
const deb = lerNotificacao('Compra no débito aprovada', 'Compra de R$ 12,00 APROVADA em PADARIA SAO JORGE para o cartão com final 1111.');
conferir(deb?.tipo === 'gasto' && deb.meio === 'debito', 'débito: mesmo formato, meio = débito');

console.log('\n--- pix (palpite cauteloso) ---');
const rec = lerNotificacao('Transferência recebida', 'Você recebeu uma transferência de R$ 50,00 de Fulano de Tal.');
conferir(rec?.tipo === 'entrada' && rec.valor === 50 && rec.descricao === 'Fulano de Tal', 'pix recebido vira entrada de Fulano de Tal');
const env = lerNotificacao('Pix enviado', 'Você enviou R$ 25,90 para MARIA SILVA.');
conferir(env?.tipo === 'gasto' && env.valor === 25.9 && env.descricao === 'Maria Silva', 'pix enviado vira gasto pra Maria Silva');
conferir(lerNotificacao('Pix', 'Cadastre sua chave Pix e receba na hora.') === null, 'pix sem valor: não sei ler');
conferir(lerNotificacao('Pix', 'Com o Pix no crédito você paga R$ 100,00 em até 12x.') === null, 'propaganda de pix com valor: não sei ler');

console.log('\n--- nomes ---');
conferir(nomeLegivel('SUHAI SEGURO*Suhai Seg') === 'Suhai Seguro', 'LOJA*abreviação: fica a loja');
conferir(nomeLegivel('IFD*IFOOD') === 'Ifood', 'prefixo de maquininha (IFD*): fica o que vem depois');
conferir(nomeLegivel('PAG*PADARIA SAO JORGE') === 'Padaria Sao Jorge', 'PAG*: fica o que vem depois');

console.log(`\n${falhas.length ? `${falhas.length} falha(s)` : 'tudo certo'}`);
process.exit(falhas.length ? 1 : 0);

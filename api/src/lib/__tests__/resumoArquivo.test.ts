import { assinarLink, conferirLink, montarResumo, nomeDoArquivo, resumoHtml, resumoPdf } from '../resumoArquivo';

// O "Baixar resumo": nome curto, link assinado que não dá pra adulterar nem
// usar depois de vencido, e o conteúdo (HTML escapado, PDF que abre).

const falhas: string[] = [];
const conferir = (ok: boolean, msg: string) => {
  if (!ok) falhas.push(msg);
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${msg}`);
};

(async () => {
  conferir(nomeDoArquivo('2026-09', 'pdf') === 'financ set 26.pdf', 'nome: "financ set 26.pdf" (pedido do dono)');
  conferir(nomeDoArquivo('2027-01', 'html') === 'financ jan 27.html', 'nome: "financ jan 27.html"');

  const agora = 1_800_000_000_000;
  const tok = assinarLink({ perfil: 1, mes: '2026-09', formato: 'pdf', expira: agora + 1000 }, 'segredo');
  conferir(conferirLink(tok, 'segredo', agora)?.perfil === 1, 'link assinado confere');
  conferir(conferirLink(tok, 'segredo', agora + 2000) === null, 'link vencido é recusado');
  conferir(conferirLink(tok, 'outro', agora) === null, 'segredo errado é recusado');
  const [corpo, sig] = tok.split('.');
  const outroPerfil = Buffer.from(JSON.stringify({ perfil: 2, mes: '2026-09', formato: 'pdf', expira: agora + 1000 })).toString('base64url');
  conferir(conferirLink(`${outroPerfil}.${sig}`, 'segredo', agora) === null, 'trocar o perfil no link invalida a assinatura');
  conferir(conferirLink(`${corpo}.`, 'segredo', agora) === null && conferirLink('lixo', 'segredo', agora) === null, 'link quebrado é recusado');

  const r = montarResumo(
    '2026-09',
    [{ data: '2026-09-05', descricao: 'Salário', valor: 3800 }],
    [
      { data: '2026-09-27', descricao: 'Auto Posto <Vovo>', valor: 49.32, categoria: 'transporte' },
      { data: '2026-09-28', descricao: 'Suhai Seguro', valor: 180.57, categoria: 'transporte' },
      { data: '2026-09-10', descricao: 'Coisa', valor: 10, categoria: null },
    ],
  );
  conferir(r.totalGastos === 239.89 && r.saldo === 3560.11, `totais (${r.totalGastos} / ${r.saldo})`);
  conferir(r.porCategoria[0].nome === 'Transporte' && r.porCategoria[0].total === 229.89, 'categoria com maior gasto primeiro');
  const html = resumoHtml(r);
  conferir(html.includes('Auto Posto &lt;Vovo&gt;') && !html.includes('<Vovo>'), 'HTML escapa o texto dos lançamentos');
  conferir(html.includes('setembro de 2026') && html.includes('R$ 3.560,11'), 'HTML tem mês e saldo em reais');
  const pdf = await resumoPdf(r);
  conferir(Buffer.from(pdf.slice(0, 5)).toString() === '%PDF-' && pdf.length > 1000, `PDF gerado (${pdf.length} bytes)`);
  const longo = montarResumo('2026-09', [], Array.from({ length: 120 }, (_, i) => ({ data: '2026-09-01', descricao: `Gasto número ${i} com um nome bem comprido que não cabe`, valor: i })));
  conferir((await resumoPdf(longo)).length > 3000, 'PDF com 120 gastos (várias páginas) não quebra');

  console.log(`\n${falhas.length ? `${falhas.length} falha(s)` : 'tudo certo'}`);
  process.exit(falhas.length ? 1 : 0);
})();

import { createHmac, timingSafeEqual } from 'crypto';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { CATEGORIA_LABEL, type Categoria } from './classificador';

// O "Baixar resumo" do Financeiro: o arquivo do mês (PDF ou HTML).
//
// O celular não baixa o arquivo por conta própria (isso exigiria peça nativa
// = APK novo). Ele pede um LINK de uso curto (10 min), assinado aqui, e o abre
// no navegador — que baixa, mostra e compartilha. O link não precisa de
// login porque a assinatura já diz de quem e de que mês ele é; adulterar
// qualquer pedaço invalida.

const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MES_LONGO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const VALIDADE_DO_LINK_MS = 10 * 60 * 1000;

export type Formato = 'pdf' | 'html';

/** "financ set 26.pdf" — área + mês, nome curto (pedido do dono). */
export function nomeDoArquivo(mes: string, formato: Formato): string {
  const [ano, m] = mes.split('-');
  return `financ ${MES_CURTO[Number(m) - 1]} ${ano.slice(2)}.${formato}`;
}

// ------------------------------------------------------------------ link

export interface PedidoDeArquivo {
  perfil: number;
  mes: string;
  formato: Formato;
  expira: number;
}

const b64 = (s: string | Buffer) => Buffer.from(s).toString('base64url');

export function assinarLink(p: PedidoDeArquivo, segredo: string): string {
  const corpo = b64(JSON.stringify(p));
  const sig = createHmac('sha256', segredo).update(corpo).digest('base64url');
  return `${corpo}.${sig}`;
}

/** O pedido, se a assinatura confere e ainda vale; senão null. */
export function conferirLink(token: string, segredo: string, agora = Date.now()): PedidoDeArquivo | null {
  const [corpo, sig] = token.split('.');
  if (!corpo || !sig) return null;
  const certo = createHmac('sha256', segredo).update(corpo).digest();
  const veio = Buffer.from(sig, 'base64url');
  if (veio.length !== certo.length || !timingSafeEqual(veio, certo)) return null;
  try {
    const p = JSON.parse(Buffer.from(corpo, 'base64url').toString('utf8')) as PedidoDeArquivo;
    if (typeof p.perfil !== 'number' || !/^\d{4}-\d{2}$/.test(p.mes) || (p.formato !== 'pdf' && p.formato !== 'html')) return null;
    if (typeof p.expira !== 'number' || p.expira < agora) return null;
    return p;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ conteúdo

export interface Lancamento {
  data: string; // AAAA-MM-DD
  descricao: string;
  valor: number;
  categoria?: string | null;
  fixo?: boolean;
}

export interface Resumo {
  mes: string;
  entradas: Lancamento[];
  gastos: Lancamento[];
  totalEntradas: number;
  totalGastos: number;
  saldo: number;
  porCategoria: { nome: string; total: number }[];
}

export function montarResumo(mes: string, entradas: Lancamento[], gastos: Lancamento[]): Resumo {
  const soma = (l: Lancamento[]) => Math.round(l.reduce((a, x) => a + x.valor, 0) * 100) / 100;
  const cats = new Map<string, number>();
  for (const g of gastos) {
    const nome = g.categoria && g.categoria in CATEGORIA_LABEL ? CATEGORIA_LABEL[g.categoria as Categoria] : 'Sem categoria';
    cats.set(nome, (cats.get(nome) ?? 0) + g.valor);
  }
  const ordenar = (l: Lancamento[]) => [...l].sort((a, b) => a.data.localeCompare(b.data) || b.valor - a.valor);
  const totalEntradas = soma(entradas);
  const totalGastos = soma(gastos);
  return {
    mes,
    entradas: ordenar(entradas),
    gastos: ordenar(gastos),
    totalEntradas,
    totalGastos,
    saldo: Math.round((totalEntradas - totalGastos) * 100) / 100,
    porCategoria: [...cats].map(([nome, total]) => ({ nome, total: Math.round(total * 100) / 100 })).sort((a, b) => b.total - a.total),
  };
}

export function reais(v: number): string {
  // Sem o "−" tipográfico: a fonte padrão do PDF não o tem.
  return `${v < 0 ? '-' : ''}R$ ${Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export function tituloDoMes(mes: string): string {
  const [ano, m] = mes.split('-');
  return `${MES_LONGO[Number(m) - 1]} de ${ano}`;
}

// ------------------------------------------------------------------ HTML

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function resumoHtml(r: Resumo): string {
  const linhas = (l: Lancamento[], mostrarCat: boolean) =>
    l
      .map(
        (x) =>
          `<tr><td>${diaMes(x.data)}</td><td>${esc(x.descricao)}${x.fixo ? ' <small>fixo</small>' : ''}</td>${
            mostrarCat ? `<td>${esc(x.categoria && x.categoria in CATEGORIA_LABEL ? CATEGORIA_LABEL[x.categoria as Categoria] : '—')}</td>` : ''
          }<td class="v">${reais(x.valor)}</td></tr>`,
      )
      .join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Financeiro · ${esc(tituloDoMes(r.mes))}</title>
<style>
body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#2A2F41;background:#F9F9FB;margin:0;padding:24px 16px;line-height:1.45}
main{max-width:720px;margin:0 auto;display:grid;gap:20px}
h1{color:#BD3D00;font-size:24px;margin:0}h2{font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:#63687E;margin:0 0 8px}
.cartao{background:#fff;border-radius:16px;padding:16px}
.totais{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.totais b{display:block;font-size:18px;font-variant-numeric:tabular-nums}
.ent{color:#15803D}.sai{color:#C1121F}
table{width:100%;border-collapse:collapse;font-size:14px}td{padding:8px 4px;border-top:1px solid #E2E4E9;vertical-align:top}
td.v{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}small{color:#63687E}
</style></head><body><main>
<h1>Financeiro · ${esc(tituloDoMes(r.mes))}</h1>
<section class="cartao totais">
<div>Entrou<b class="ent">${reais(r.totalEntradas)}</b></div>
<div>Saiu<b class="sai">${reais(r.totalGastos)}</b></div>
<div>Saldo<b class="${r.saldo < 0 ? 'sai' : 'ent'}">${reais(r.saldo)}</b></div>
</section>
${r.porCategoria.length ? `<section class="cartao"><h2>Gastos por categoria</h2><table>${r.porCategoria.map((c) => `<tr><td>${esc(c.nome)}</td><td class="v">${reais(c.total)}</td></tr>`).join('')}</table></section>` : ''}
<section class="cartao"><h2>Gastos</h2>${r.gastos.length ? `<table>${linhas(r.gastos, true)}</table>` : '<p>Nenhum gasto no mês.</p>'}</section>
<section class="cartao"><h2>Entradas</h2>${r.entradas.length ? `<table>${linhas(r.entradas, false)}</table>` : '<p>Nenhuma entrada no mês.</p>'}</section>
<small>Gerado pelo PaceDive.</small>
</main></body></html>`;
}

// ------------------------------------------------------------------ PDF

// A fonte padrão do PDF (Helvetica) só escreve o alfabeto latino básico
// (WinAnsi). O que ela não tem vira "?" em vez de quebrar a geração.
function paraWinAnsi(s: string): string {
  return s
    .replace(/[−–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E -ÿ]/g, '?');
}

export async function resumoPdf(r: Resumo): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Financeiro - ${tituloDoMes(r.mes)}`);
  doc.setProducer('PaceDive');
  const normal = await doc.embedFont(StandardFonts.Helvetica);
  const negrito = await doc.embedFont(StandardFonts.HelveticaBold);
  const TEXTO = rgb(0.165, 0.184, 0.255);
  const MUDO = rgb(0.388, 0.408, 0.494);
  const LARANJA = rgb(0.741, 0.239, 0);
  const VERDE = rgb(0.082, 0.502, 0.239);
  const VERMELHO = rgb(0.757, 0.071, 0.122);
  const LINHA = rgb(0.886, 0.894, 0.914);
  const [W, H] = [595.28, 841.89]; // A4
  const M = 48;

  let pagina: PDFPage = doc.addPage([W, H]);
  let y = H - M;
  const escrever = (t: string, x: number, tam: number, fonte: PDFFont, cor = TEXTO) =>
    pagina.drawText(paraWinAnsi(t), { x, y, size: tam, font: fonte, color: cor });
  const direita = (t: string, xFim: number, tam: number, fonte: PDFFont, cor = TEXTO) => {
    const s = paraWinAnsi(t);
    pagina.drawText(s, { x: xFim - fonte.widthOfTextAtSize(s, tam), y, size: tam, font: fonte, color: cor });
  };
  // Texto maior que a coluna termina em "..." (a Helvetica do PDF não tem "…").
  const cortar = (t: string, max: number, tam: number, fonte: PDFFont) => {
    const s = paraWinAnsi(t);
    if (fonte.widthOfTextAtSize(s, tam) <= max) return s;
    let n = s.length;
    while (n > 1 && fonte.widthOfTextAtSize(s.slice(0, n) + '...', tam) > max) n--;
    return s.slice(0, n).trimEnd() + '...';
  };
  const espaco = (h: number) => {
    y -= h;
    if (y < M) {
      pagina = doc.addPage([W, H]);
      y = H - M;
    }
  };

  escrever(`Financeiro - ${tituloDoMes(r.mes)}`, M, 20, negrito, LARANJA);
  espaco(34);
  const col = (W - 2 * M) / 3;
  [['Entrou', r.totalEntradas, VERDE], ['Saiu', r.totalGastos, VERMELHO], ['Saldo', r.saldo, r.saldo < 0 ? VERMELHO : VERDE]].forEach(
    ([rot, v, cor], i) => {
      pagina.drawText(String(rot), { x: M + col * i, y, size: 10, font: normal, color: MUDO });
      pagina.drawText(paraWinAnsi(reais(v as number)), { x: M + col * i, y: y - 18, size: 15, font: negrito, color: cor as ReturnType<typeof rgb> });
    },
  );
  espaco(46);

  const secao = (titulo: string) => {
    espaco(10);
    escrever(titulo.toUpperCase(), M, 10, negrito, MUDO);
    espaco(8);
  };
  const linha = (cols: { t: string; x: number; max?: number; dir?: boolean; cor?: ReturnType<typeof rgb> }[]) => {
    espaco(18);
    pagina.drawLine({ start: { x: M, y: y + 13 }, end: { x: W - M, y: y + 13 }, thickness: 0.5, color: LINHA });
    for (const c of cols) {
      if (c.dir) direita(c.t, c.x, 10, normal, c.cor);
      else pagina.drawText(c.max ? cortar(c.t, c.max, 10, normal) : paraWinAnsi(c.t), { x: c.x, y, size: 10, font: normal, color: c.cor ?? TEXTO });
    }
  };

  if (r.porCategoria.length) {
    secao('Gastos por categoria');
    for (const c of r.porCategoria) linha([{ t: c.nome, x: M }, { t: reais(c.total), x: W - M, dir: true }]);
    espaco(16);
  }
  secao('Gastos');
  if (!r.gastos.length) linha([{ t: 'Nenhum gasto no mês.', x: M, cor: MUDO }]);
  for (const g of r.gastos) {
    const cat = g.categoria && g.categoria in CATEGORIA_LABEL ? CATEGORIA_LABEL[g.categoria as Categoria] : '';
    linha([
      { t: diaMes(g.data), x: M },
      { t: g.descricao + (g.fixo ? ' (fixo)' : ''), x: M + 44, max: 250 },
      { t: cat, x: M + 310, max: 100, cor: MUDO },
      { t: reais(g.valor), x: W - M, dir: true },
    ]);
  }
  espaco(16);
  secao('Entradas');
  if (!r.entradas.length) linha([{ t: 'Nenhuma entrada no mês.', x: M, cor: MUDO }]);
  for (const e of r.entradas) {
    linha([{ t: diaMes(e.data), x: M }, { t: e.descricao, x: M + 44, max: 350 }, { t: reais(e.valor), x: W - M, dir: true }]);
  }
  espaco(28);
  escrever('Gerado pelo PaceDive.', M, 9, normal, MUDO);
  return doc.save();
}

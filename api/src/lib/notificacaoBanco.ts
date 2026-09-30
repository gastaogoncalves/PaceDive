// Lê a notificação que o app do Nubank mostra no celular e diz o que ela é.
//
// O celular (APK) só repassa o título e o texto de TODA notificação do Nubank;
// quem entende é este arquivo, no servidor. Assim uma regra nova é só um
// deploy — não precisa de APK novo.
//
// Três respostas possíveis:
//  - lançamento (gasto ou entrada) → vira gasto/entrada na hora;
//  - ignorar → sabemos o que é e não é dinheiro (ex.: "Cartão verificado");
//  - null → não sei ler. Fica guardada e aparece no Financeiro como "não
//    consegui ler", pra o dono mostrar e a regra ser escrita (pedido dele).
//
// Formatos conferidos em print do dono (27–28/09/2026):
//   "Compra no crédito aprovada"
//   "Compra de R$ 180,57 APROVADA em SUHAI SEGURO*Suhai Seg para o cartão com final 2711."
//   "Cartão verificado"
//   "SEG *ZeroAuth acabou de verificar se o seu cartão com final 2711 está ativo…"
// Débito e Pix ainda NÃO foram vistos num print: as regras deles são palpites
// cautelosos (exigem as palavras certas E um valor); o que não casar cai em
// "não consegui ler", nunca num lançamento errado por chute.

export type Meio = 'credito' | 'debito' | 'pix';

export type LeituraDoBanco =
  | { tipo: 'gasto'; valor: number; descricao: string; meio: Meio; cartao?: string }
  | { tipo: 'entrada'; valor: number; descricao: string; meio: Meio }
  | { tipo: 'ignorar'; motivo: string };

/** "R$ 1.234,56" → 1234.56. */
function valorEmReais(texto: string): number | null {
  // Centavos opcionais: "R$ 50" também aparece.
  const m = texto.match(/R\$\s*(\d{1,3}(?:\.\d{3})*(?:,\d{2})?|\d+(?:,\d{2})?)(?![\d,])/);
  if (!m) return null;
  const n = Number(m[1].replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Nome de estabelecimento de maquininha → nome legível.
 * "SUHAI SEGURO*Suhai Seg" → "Suhai Seguro"; "AUTO POSTO VOVO RAPHA" →
 * "Auto Posto Vovo Rapha"; "Wellhub Giovanna Gumie" fica como está.
 */
export function nomeLegivel(bruto: string): string {
  let nome = bruto.trim();
  // "LOJA*Abreviação": fica a loja. Mas "PAG*LOJA" / "IFD*IFOOD": o que vem
  // antes é o prefixo da maquininha, e fica o que vem depois.
  const partes = nome.split('*').map((p) => p.trim()).filter(Boolean);
  if (partes.length > 1) {
    nome = partes[0].length <= 3 || /^(PAG|MP|PICPAY|IFD|EC|PAGSEGURO|SEG)$/i.test(partes[0]) ? partes[1] : partes[0];
  }
  nome = nome.replace(/\s{2,}/g, ' ');
  if (nome === nome.toUpperCase()) {
    nome = nome.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, e: string, l: string) => e + l.toUpperCase());
  }
  return nome.slice(0, 120);
}

export function lerNotificacao(titulo: string, texto: string): LeituraDoBanco | null {
  const t = semAcento(titulo);
  const x = semAcento(texto);

  // Cartão verificado (loja testando o cartão com R$ 0): não é gasto.
  if (/cartao (foi )?verificado/.test(t) || /cartao (foi )?verificado/.test(x) || x.includes('acabou de verificar se o seu cartao')) {
    return { tipo: 'ignorar', motivo: 'verificação de cartão' };
  }
  if (/cartao (foi )?adicionado/.test(t) || /cartao (foi )?adicionado/.test(x)) {
    return { tipo: 'ignorar', motivo: 'cartão adicionado' };
  }
  // Compra cancelada, recusada ou não aprovada: NUNCA vira gasto.
  const tudo = `${t} ${x}`;
  if (/\bcompra\b/.test(tudo) && /\b(cancelad[ao]|recusad[ao]|negad[ao]|nao aprovad[ao]|estornad[ao])\b/.test(tudo)) {
    return { tipo: 'ignorar', motivo: 'compra não aprovada' };
  }

  // Compra no crédito/débito: "Compra de R$ X APROVADA em LOJA para o cartão
  // com final NNNN." (também "no cartão final NNNN", ou sem o cartão).
  const compra = texto.match(
    /compra de R\$\s*[\d.]+(?:,\d{2})?\s+aprovada em\s+(.+?)(?:\s+(?:para|no) o?\s*cart[aã]o (?:com )?final\s+(\d{4}))?\.?\s*$/i,
  );
  if (compra) {
    const valor = valorEmReais(texto);
    if (valor === null) return null;
    const meio: Meio = t.includes('debito') || x.includes('debito') ? 'debito' : 'credito';
    return { tipo: 'gasto', valor, descricao: nomeLegivel(compra[1]), meio, ...(compra[2] ? { cartao: compra[2] } : {}) };
  }

  // Pix/transferência (palpite até chegar um print): tem que dizer claramente
  // se recebeu ou enviou, e ter um valor.
  const valor = valorEmReais(texto) ?? valorEmReais(titulo);
  const ehPix = /\b(pix|transferencia)\b/.test(t) || /\b(pix|transferencia)\b/.test(x);
  if (valor !== null && ehPix) {
    // O nome é o último "de …"/"para …" que não é o valor ("de R$ 50,00").
    const nome = (palavra: string) =>
      [...texto.matchAll(new RegExp(`\\b${palavra}\\s+([^.,]+?)(?:\\s+(?:foi|via|pelo|pela|no|na)\\b|[.,]|$)`, 'gi'))]
        .map((m) => m[1])
        .filter((n) => !/R\$|\d/.test(n))
        .pop();
    const de = nome('de');
    const para = nome('para');
    if (/\brecebe(u|mos|ida|ido)\b/.test(t) || /\brecebe(u|mos|ida|ido)\b/.test(x)) {
      const quem = de ? nomeLegivel(de) : 'Pix recebido';
      return { tipo: 'entrada', valor, descricao: quem, meio: 'pix' };
    }
    if (/\b(enviad[oa]|enviou|realizad[oa]|feit[oa])\b/.test(t) || /\b(enviad[oa]|enviou)\b/.test(x)) {
      const quem = para ? nomeLegivel(para) : 'Pix enviado';
      return { tipo: 'gasto', valor, descricao: quem, meio: 'pix' };
    }
  }

  return null;
}

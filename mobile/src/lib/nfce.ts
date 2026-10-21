// Chave de acesso da NFC-e: 44 dígitos com significado posicional.
//
// O QR do cupom abre uma URL da SEFAZ com a chave dentro. Extrair e validar
// ANTES de ir na rede evita mandar lixo pro site do governo quando a leitura
// sai torta — e deixa o app dizer "esse QR não é de nota fiscal" na hora.

export interface ChaveNFCe {
  chave: string;
  uf: string;
  ano: number;
  mes: number;
  cnpj: string;
  modelo: string;
  serie: number;
  numero: number;
  /** 1 = emitida com a SEFAZ no ar; 9 = em contingência (fora do ar). */
  tipoEmissao: number;
}

const UF_POR_CODIGO: Record<string, string> = {
  '11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO',
  '21': 'MA', '22': 'PI', '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL',
  '28': 'SE', '29': 'BA', '31': 'MG', '32': 'ES', '33': 'RJ', '35': 'SP', '41': 'PR',
  '42': 'SC', '43': 'RS', '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF',
};

/**
 * Dígito verificador: módulo 11 com pesos 2..9 cíclicos, da direita pra
 * esquerda. Resto 0 ou 1 vira dígito 0 — é a regra da SEFAZ, não um
 * arredondamento qualquer.
 */
export function digitoVerificador(dados43: string): number {
  let soma = 0;
  let peso = 2;
  for (let i = dados43.length - 1; i >= 0; i--) {
    soma += Number(dados43[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  return resto === 0 || resto === 1 ? 0 : 11 - resto;
}

export function chaveValida(chave: string): boolean {
  const limpa = chave.replace(/\D/g, '');
  if (limpa.length !== 44) return false;
  return digitoVerificador(limpa.slice(0, 43)) === Number(limpa[43]);
}

/** Quebra a chave nos campos que ela carrega. `null` se não for válida. */
export function lerChave(bruta: string): ChaveNFCe | null {
  const c = bruta.replace(/\D/g, '');
  if (!chaveValida(c)) return null;

  const uf = UF_POR_CODIGO[c.slice(0, 2)];
  if (!uf) return null;

  return {
    chave: c,
    uf,
    ano: 2000 + Number(c.slice(2, 4)),
    mes: Number(c.slice(4, 6)),
    cnpj: c.slice(6, 20),
    modelo: c.slice(20, 22), // 65 = NFC-e, 55 = NF-e
    serie: Number(c.slice(22, 25)),
    numero: Number(c.slice(25, 34)),
    tipoEmissao: Number(c[34]),
  };
}

/**
 * Extrai a chave do que o leitor de QR devolveu.
 *
 * O QR da NFC-e é uma URL com `?p=chave|versao|ambiente|...`, mas o formato
 * varia por estado — alguns põem a chave em `chNFe=`, outros mandam só os 44
 * dígitos. Cobrimos os três, e no fim ainda procuramos qualquer sequência de
 * 44 dígitos como rede de segurança.
 */
export function extrairChave(conteudoQR: string): ChaveNFCe | null {
  const tentativas: string[] = [];

  const p = conteudoQR.match(/[?&]p=([^|&\s]+)/i);
  if (p) tentativas.push(p[1]);

  const ch = conteudoQR.match(/chNFe=(\d{44})/i);
  if (ch) tentativas.push(ch[1]);

  const solta = conteudoQR.match(/\d{44}/);
  if (solta) tentativas.push(solta[0]);

  tentativas.push(conteudoQR);

  for (const t of tentativas) {
    const lida = lerChave(t);
    if (lida) return lida;
  }
  return null;
}

/**
 * URL de consulta da SEFAZ pro estado da chave.
 *
 * Se o QR veio com a URL completa, ela é a fonte mais confiável (pode trazer
 * o hash que a SEFAZ confere). Só com a chave (digitada à mão, quando o QR
 * está borrado), monta o QR versão 3: na nota emitida com a SEFAZ no ar ele é
 * só `chave|3|ambiente`, sem hash — é o formato que os cupons de SP já trazem
 * (out/2026). Nota em contingência precisa de mais dados: `null`.
 */
export function urlConsulta(qrOriginal: string, chave: ChaveNFCe): string | null {
  if (/^https?:\/\//i.test(qrOriginal)) return qrOriginal;
  if (chave.tipoEmissao !== 1) return null;
  return `https://www.nfce.fazenda.${chave.uf.toLowerCase()}.gov.br/qrcode?p=${chave.chave}|3|1`;
}

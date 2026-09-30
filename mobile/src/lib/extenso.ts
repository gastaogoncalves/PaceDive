// Números por extenso → dígitos: "mil e duzentos" → 1200, "cinquenta e dois"
// → 52, "cento e vinte" → 120. Usado na voz (dinheiro, parcelas) e no treino.
//
// Por palavra (o texto já chega minúsculo, sem acento e com um espaço entre
// palavras). "um"/"uma" soltos são artigo, não número ("comprei um tênis"), e
// só contam dentro de uma sequência ("vinte e um") ou antes de "mil".
// Erro de digitação de uma letra em palavra longa também vale ("cinqueta").

const VALOR: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezesseis: 16,
  dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50,
  sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200,
  duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400,
  quinhentos: 500, quinhentas: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900,
};

function distancia(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** O valor da palavra, com tolerância a 1 letra errada nas longas. */
function valorDe(p: string): number | undefined {
  if (p in VALOR) return VALOR[p];
  if (p.length < 7) return undefined;
  const achada = Object.keys(VALOR).find((k) => k.length >= 7 && distancia(k, p) <= 1);
  return achada ? VALOR[achada] : undefined;
}

const ehNumero = (p: string | undefined) => !!p && (p === 'mil' || valorDe(p) !== undefined);

export function porExtenso(texto: string): string {
  const p = texto.split(' ');
  const saida: string[] = [];
  let i = 0;
  while (i < p.length) {
    // "2 mil", "1,5 mil": o número já veio em dígitos.
    if (p[i] === 'mil' && /^\d+(?:,\d+)?$/.test(saida[saida.length - 1] ?? '')) {
      const n = parseFloat(saida.pop()!.replace(',', '.'));
      saida.push(String(Math.round(n * 1000)));
      i++;
      continue;
    }
    const artigo = (p[i] === 'um' || p[i] === 'uma') && p[i + 1] !== 'mil';
    if (!ehNumero(p[i]) || artigo) {
      saida.push(p[i]);
      i++;
      continue;
    }
    let total = 0;
    let atual = 0;
    let j = i;
    while (j < p.length) {
      if (p[j] === 'mil') {
        total += (atual || 1) * 1000;
        atual = 0;
        j++;
      } else if (ehNumero(p[j])) {
        atual += valorDe(p[j])!;
        j++;
      } else if (p[j] === 'e' && ehNumero(p[j + 1])) {
        j++;
      } else break;
    }
    saida.push(String(total + atual));
    i = j;
  }
  return saida.join(' ');
}

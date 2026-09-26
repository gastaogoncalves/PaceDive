// Feriados do Brasil: nacionais calculados aqui, estaduais e municipais lidos
// de `feriados.json` (gerado por `scripts/gerarFeriados.ts`).
//
// Tudo vira REGRA, não data: "0709" é todo 9 de julho, "P+60" é 60 dias
// depois do domingo de Páscoa (Corpus Christi). Assim a lista vale pra
// qualquer ano, e não só pros anos que a base pública trazia.
//
// Funções puras — o teste (`feriados.test.ts`) confere os nacionais contra a
// base pública de 2010 a 2026.

export type TipoDeFeriado = 'nacional' | 'estadual' | 'municipal' | 'facultativo';

export interface Feriado {
  date: string; // AAAA-MM-DD
  nome: string;
  tipo: TipoDeFeriado;
}

/** [regra, índice do nome em `nomes`, 1 = ponto facultativo] */
export type Entrada = [string, number] | [string, number, 1];

export interface Dados {
  nomes: string[];
  estados: Record<string, Entrada[]>;
  municipios: Record<string, Entrada[]>;
  /** [código IBGE, nome, UF] */
  cidades: [number, string, string][];
}

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher, calendário gregoriano). */
export function pascoa(ano: number): string {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

function somarDias(iso: string, dias: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** A data de uma regra num ano. */
export function dataDaRegra(regra: string, ano: number): string {
  if (regra.startsWith('P')) return somarDias(pascoa(ano), Number(regra.slice(1)));
  return `${ano}-${regra.slice(0, 2)}-${regra.slice(2, 4)}`;
}

// Lei 662/1949, 6.802/1980 (Aparecida) e 14.759/2023 (Consciência Negra).
const NACIONAIS: [string, string][] = [
  ['0101', 'Confraternização Universal'],
  ['P-2', 'Sexta-feira Santa'],
  ['0421', 'Tiradentes'],
  ['0501', 'Dia do Trabalho'],
  ['0907', 'Independência do Brasil'],
  ['1012', 'Nossa Senhora Aparecida'],
  ['1102', 'Finados'],
  ['1115', 'Proclamação da República'],
  ['1120', 'Consciência Negra'],
  ['1225', 'Natal'],
];

// Ponto facultativo no país inteiro: não é feriado por lei federal, mas quase
// todo mundo trata como. Aparece marcado como facultativo.
const FACULTATIVOS: [string, string][] = [
  ['P-48', 'Carnaval'],
  ['P-47', 'Carnaval'],
  ['P-46', 'Quarta-feira de Cinzas (até 14h)'],
  ['P+60', 'Corpus Christi'],
];

export function feriadosNacionais(ano: number): Feriado[] {
  return [
    ...NACIONAIS.filter(([regra]) => regra !== '1120' || ano >= 2024).map(([regra, nome]) => ({
      date: dataDaRegra(regra, ano),
      nome,
      tipo: 'nacional' as const,
    })),
    ...FACULTATIVOS.map(([regra, nome]) => ({
      date: dataDaRegra(regra, ano),
      nome,
      tipo: 'facultativo' as const,
    })),
  ];
}

const PESO: Record<TipoDeFeriado, number> = { nacional: 3, estadual: 2, municipal: 1, facultativo: 0 };

/**
 * Os feriados de um lugar entre duas datas, um por dia.
 *
 * Quando o mesmo dia aparece em mais de uma lista, vale o mais forte: a
 * Consciência Negra que São Paulo também lista como municipal continua
 * nacional, e o Corpus Christi facultativo vira feriado nas cidades que o
 * decretaram.
 */
export function feriadosDoLocal(
  dados: Dados,
  local: { uf: string; ibge: number } | null,
  de: string,
  ate: string,
): Feriado[] {
  const anoDe = Number(de.slice(0, 4));
  const anoAte = Number(ate.slice(0, 4));
  const porDia = new Map<string, Feriado>();

  const guardar = (f: Feriado) => {
    if (f.date < de || f.date > ate) return;
    const atual = porDia.get(f.date);
    if (!atual || PESO[f.tipo] > PESO[atual.tipo]) porDia.set(f.date, f);
  };

  const daBase = (entradas: Entrada[] | undefined, tipo: TipoDeFeriado, ano: number) => {
    for (const [regra, nome, facultativo] of entradas ?? []) {
      guardar({ date: dataDaRegra(regra, ano), nome: dados.nomes[nome], tipo: facultativo ? 'facultativo' : tipo });
    }
  };

  for (let ano = anoDe; ano <= anoAte; ano++) {
    feriadosNacionais(ano).forEach(guardar);
    if (!local) continue;
    daBase(dados.estados[local.uf], 'estadual', ano);
    daBase(dados.municipios[String(local.ibge)], 'municipal', ano);
  }
  return [...porDia.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** "sao jose" acha "São José": sem acento, sem caixa. */
export function semAcento(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export interface Cidade {
  ibge: number;
  nome: string;
  uf: string;
}

/**
 * Cidades pelo nome. As que COMEÇAM com o texto vêm antes das que só o
 * contêm, e capital nenhuma é privilegiada: quem digita "campinas" quer
 * Campinas, não o que vier primeiro no alfabeto.
 */
export function buscarCidades(dados: Dados, texto: string, limite = 20): Cidade[] {
  const q = semAcento(texto);
  if (q.length < 2) return [];
  const comeca: Cidade[] = [];
  const contem: Cidade[] = [];
  for (const [ibge, nome, uf] of dados.cidades) {
    const n = semAcento(nome);
    if (n.startsWith(q)) comeca.push({ ibge, nome, uf });
    else if (n.includes(q)) contem.push({ ibge, nome, uf });
  }
  const porNome = (a: Cidade, b: Cidade) => a.nome.localeCompare(b.nome, 'pt-BR') || a.uf.localeCompare(b.uf);
  return [...comeca.sort(porNome), ...contem.sort(porNome)].slice(0, limite);
}

export function acharCidade(dados: Dados, ibge: number): Cidade | null {
  const c = dados.cidades.find(([codigo]) => codigo === ibge);
  return c ? { ibge: c[0], nome: c[1], uf: c[2] } : null;
}

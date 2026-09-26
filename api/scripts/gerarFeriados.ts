// Gera `src/lib/feriados.json` a partir da base pública de feriados.
//
// Base: github.com/joaopbini/feriados-brasil (licença MIT) — feriados
// estaduais e municipais dos 5.570 municípios, ano a ano.
//
// A base traz DATAS de cada ano; aqui elas viram REGRAS, pra valer em
// qualquer ano: data fixa ("0709") ou distância até a Páscoa ("P+60"). Uma
// data é móvel quando o nome diz (Corpus Christi, Sexta-feira Santa,
// Carnaval...) ou, pros sem nome ("Feriado Municipal"), quando o ano anterior
// da base tem a mesma distância até a Páscoa e não o mesmo dia do mês.
//
// Os nacionais não vêm daqui: são calculados em `lib/feriados.ts`.
//
// Rodar (de api/), quando sair um ano novo na base:
//   git clone --depth 1 https://github.com/joaopbini/feriados-brasil /tmp/fb
//   npx tsx scripts/gerarFeriados.ts /tmp/fb 2026

import fs from 'fs';
import path from 'path';
import { pascoa, type Dados, type Entrada } from '../src/lib/feriados';

const [base, anoTexto] = process.argv.slice(2);
if (!base || !anoTexto) {
  console.error('uso: npx tsx scripts/gerarFeriados.ts <pasta da base> <ano mais recente>');
  process.exit(1);
}
const ANO = Number(anoTexto);
const dados = path.join(base, 'dados');

/** CSV simples com aspas duplas (o formato da base). */
function lerCsv(arquivo: string): string[][] {
  const texto = fs.readFileSync(arquivo, 'utf8');
  const linhas: string[][] = [];
  let campo = '';
  let linha: string[] = [];
  let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ',') { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      linha.push(campo); campo = '';
      if (linha.some((x) => x !== '')) linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas;
}

function diasEntre(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

interface Linha { data: string; nome: string; uf: string; ibge: string }

function lerAno(tipo: string, ano: number): Linha[] {
  const arquivo = path.join(dados, 'feriados', tipo, 'csv', `${ano}.csv`);
  if (!fs.existsSync(arquivo)) return [];
  return lerCsv(arquivo)
    .filter((l) => l.length >= 6)
    .map(([dmy, nome, , , uf, ibge]) => {
      const [d, m, a] = dmy.split('/');
      return { data: `${a}-${m}-${d}`, nome: nome.trim(), uf: uf.trim(), ibge: ibge.trim() };
    });
}

const MOVEL = /corpus|sexta|paix[aã]o|carnaval|cinzas|p[aá]scoa|ramos|ascens|pentecost|sant[ií]ssima trindade|quinta-feira santa/i;
const GENERICO = /^feriado municipal$|^feriado$|^facultativo$/i;

const nomes: string[] = [];
const indice = new Map<string, number>();
const nomeIdx = (n: string) => {
  let i = indice.get(n);
  if (i === undefined) { i = nomes.length; nomes.push(n); indice.set(n, i); }
  return i;
};

const estados: Record<string, Entrada[]> = {};
const municipios: Record<string, Entrada[]> = {};

function regraDe(l: Linha, anteriores: Linha[]): string {
  const offset = diasEntre(pascoa(ANO), l.data);
  const mmdd = l.data.slice(5, 7) + l.data.slice(8, 10);
  if (MOVEL.test(l.nome)) return `P${offset >= 0 ? '+' : ''}${offset}`;
  if (GENERICO.test(l.nome)) {
    const mesmoDia = anteriores.some((a) => a.data.slice(5) === l.data.slice(5));
    const mesmaDistancia = anteriores.some((a) => diasEntre(pascoa(ANO - 1), a.data) === offset);
    if (!mesmoDia && mesmaDistancia) return `P${offset >= 0 ? '+' : ''}${offset}`;
  }
  return mmdd;
}

// Os que coincidem com um nacional (Sexta-feira Santa, Consciência Negra
// repetidos na lista da cidade) não acrescentam nada.
// Onde a base registrou o dia em que o feriado foi transferido naquele ano,
// e não o da lei. Vale a lei (a própria descrição da base cita a data).
const CORRECOES: Record<string, string> = {
  'AC|Dia do Católico': '0120', // Lei estadual 3.137/2016
};

const JA_NACIONAIS = new Set(['0101', 'P-2', '0421', '0501', '0907', '1012', '1102', '1115', '1120', '1225']);

for (const [tipo, facultativo] of [['estadual', false], ['municipal', false], ['facultativo', true]] as const) {
  const atuais = lerAno(tipo, ANO);
  const anteriores = lerAno(tipo, ANO - 1);
  for (const l of atuais) {
    if (!l.uf) continue; // facultativo nacional: calculado no código
    const chave = l.ibge ? l.ibge : l.uf;
    const destino = l.ibge ? municipios : estados;
    const doMesmoLugar = anteriores.filter((a) => (a.ibge || a.uf) === chave && !!a.ibge === !!l.ibge);
    const regra = CORRECOES[`${chave}|${l.nome}`] ?? regraDe(l, doMesmoLugar);
    if (JA_NACIONAIS.has(regra)) continue;
    const lista = (destino[chave] ??= []);
    if (lista.some(([r]) => r === regra)) continue; // mesmo dia listado duas vezes
    const nome = GENERICO.test(l.nome) ? (facultativo ? 'Ponto facultativo' : 'Feriado municipal') : l.nome;
    lista.push(facultativo ? [regra, nomeIdx(nome), 1] : [regra, nomeIdx(nome)]);
  }
}

const ufPorCodigo = new Map(
  lerCsv(path.join(dados, 'localizacao', 'estados', 'estados.csv')).map(([codigo, uf]) => [codigo, uf]),
);
const cidades: Dados['cidades'] = lerCsv(path.join(dados, 'localizacao', 'municipios', 'municipios.csv')).map(
  ([ibge, nome, , , , codigoUf]) => [Number(ibge), nome, ufPorCodigo.get(codigoUf) ?? ''],
);
if (cidades.some(([, , uf]) => !uf)) throw new Error('cidade sem UF — o formato da base mudou?');

const saida: Dados & { fonte: string; ano: number } = {
  fonte: 'github.com/joaopbini/feriados-brasil (MIT)',
  ano: ANO,
  nomes,
  estados,
  municipios,
  cidades,
};
const destino = path.resolve(__dirname, '..', 'src', 'lib', 'feriados.json');
fs.writeFileSync(destino, JSON.stringify(saida));
const moveis = Object.values(municipios).flat().filter(([r]) => r.startsWith('P')).length;
console.log(
  `${cidades.length} cidades, ${Object.keys(estados).length} estados, ` +
    `${Object.keys(municipios).length} municípios com feriado (${moveis} regras móveis), ` +
    `${(fs.statSync(destino).size / 1024).toFixed(0)} KB → ${path.relative(process.cwd(), destino)}`,
);

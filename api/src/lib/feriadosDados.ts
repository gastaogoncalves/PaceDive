import json from './feriados.json';
import type { Dados } from './feriados';

// A base de feriados estaduais e municipais (gerada por
// `scripts/gerarFeriados.ts`). Fica no servidor, e não no app: são ~300 KB
// que cada atualização do app teria que baixar de novo.
export const DADOS_DE_FERIADOS = json as unknown as Dados;

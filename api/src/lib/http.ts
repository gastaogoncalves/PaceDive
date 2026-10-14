import { NextRequest, NextResponse } from 'next/server';
import { requireApiKey } from './auth';

// Antes, cada rota repetia a checagem de key e não tratava erro nenhum:
// um JSON malformado ou o banco fora do ar viravam 500 sem mensagem.

export class BadRequest extends Error {}

/** 401: quem está pedindo não provou quem é. O app reage mandando entrar de novo. */
export class Unauthorized extends Error {}

/** 403: sabemos quem é, mas isso ele não pode (ex.: a sessão do relógio). */
export class Proibido extends Error {}

type Handler<C> = (req: NextRequest, ctx: C) => Promise<NextResponse>;

/** Envolve o handler com auth + tratamento de erro. */
/**
 * O código SQLSTATE do erro do Postgres, quando houver.
 *
 * O driver às vezes embrulha o erro original (`cause`), então olha nos dois.
 * 22001 = string_data_right_truncation: valor maior que o varchar da coluna.
 */
function codigoDoPostgres(e: unknown): string | undefined {
  const direto = (e as { code?: unknown })?.code;
  if (typeof direto === 'string') return direto;
  const causa = (e as { cause?: { code?: unknown } })?.cause?.code;
  return typeof causa === 'string' ? causa : undefined;
}

export function route<C>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      const denied = await requireApiKey(req);
      if (denied) return denied;
      return await handler(req, ctx);
    } catch (e) {
      if (e instanceof BadRequest) {
        return NextResponse.json({ error: e.message }, { status: 400 });
      }
      if (e instanceof Unauthorized) {
        return NextResponse.json({ error: e.message }, { status: 401 });
      }
      if (e instanceof Proibido) {
        return NextResponse.json({ error: e.message }, { status: 403 });
      }

      // Erro de ENTRADA que só o banco sabe detectar vira 400 com recado.
      //
      // Valor maior que a coluna chegava aqui como 500 "erro interno" — foi o
      // que aconteceu com "último dia útil", cujo nome não cabia na coluna de
      // repetição. Isso não é defeito de servidor, é um dado que não coube, e
      // a pessoa merece saber qual. A mensagem é escrita aqui, e não repassada
      // do banco, pelo mesmo motivo do bloco abaixo.
      const codigo = codigoDoPostgres(e);

      // 42P01 = tabela inexistente: o código já usa uma tabela nova que o
      // banco ainda não tem. Não é bug nem dado ruim — falta criar a tabela
      // (SQL no Neon, veja "Publicar" no CLAUDE.md). Dizer isso poupa uma caçada.
      if (codigo === '42P01') {
        console.error('[api] tabela ainda não criada no banco', e);
        return NextResponse.json(
          { error: 'essa função ainda não está pronta no servidor (falta criar a tabela no banco)' },
          { status: 503 },
        );
      }

      // 42703 = coluna inexistente: mesma história, com uma coluna nova
      // (ex.: `timings.millis`) que ainda não foi criada no banco.
      if (codigo === '42703') {
        console.error('[api] coluna ainda não criada no banco', e);
        return NextResponse.json(
          { error: 'essa função precisa de uma atualização no banco (falta criar uma coluna)' },
          { status: 503 },
        );
      }

      if (codigo === '22001') {
        console.error('[api] valor maior que a coluna', e);
        return NextResponse.json(
          { error: 'um dos campos passou do tamanho permitido' },
          { status: 400 },
        );
      }

      // O erro cru vai pro log do servidor, NÃO pra resposta.
      //
      // Antes a mensagem da exceção era devolvida ao cliente, e mensagem de
      // banco costuma trazer nome de tabela, coluna e às vezes pedaço da
      // string de conexão — um mapa do sistema entregue a quem provocou o erro
      // de propósito.
      console.error('[api]', e);
      return NextResponse.json({ error: 'erro interno' }, { status: 500 });
    }
  };
}

export async function readJson(req: NextRequest): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequest('o corpo da requisição precisa ser um objeto JSON');
    }
    return body as Record<string, unknown>;
  } catch (e) {
    if (e instanceof BadRequest) throw e;
    throw new BadRequest('JSON inválido no corpo da requisição');
  }
}

export function numericId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new BadRequest(`id inválido: ${raw}`);
  return id;
}

// --- validadores mínimos (sem trazer uma lib de schema pra um app pessoal) ---

export function str(body: Record<string, unknown>, field: string, required = true): string | undefined {
  const v = body[field];
  if (v === undefined || v === null) {
    if (required) throw new BadRequest(`${field} é obrigatório`);
    return undefined;
  }
  if (typeof v !== 'string' || !v.trim()) throw new BadRequest(`${field} precisa ser texto não vazio`);
  return v.trim();
}

export function oneOf<T extends string>(
  body: Record<string, unknown>,
  field: string,
  allowed: readonly T[],
  required = true,
): T | undefined {
  const v = str(body, field, required);
  if (v === undefined) return undefined;
  if (!allowed.includes(v as T)) {
    throw new BadRequest(`${field} precisa ser um de: ${allowed.join(', ')}`);
  }
  return v as T;
}

export function bool(body: Record<string, unknown>, field: string): boolean | undefined {
  const v = body[field];
  if (v === undefined) return undefined;
  if (typeof v !== 'boolean') throw new BadRequest(`${field} precisa ser true ou false`);
  return v;
}

export function amount(body: Record<string, unknown>, field: string, required = true): number | undefined {
  const v = body[field];
  if (v === undefined || v === null) {
    if (required) throw new BadRequest(`${field} é obrigatório`);
    return undefined;
  }
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) {
    throw new BadRequest(`${field} precisa ser um número maior ou igual a zero`);
  }
  return n;
}

/** 'YYYY-MM-DD'; aceita null quando o campo é opcional. */
export function isoDate(
  body: Record<string, unknown>,
  field: string,
  required = true,
): string | null | undefined {
  const v = body[field];
  if (v === undefined) {
    if (required) throw new BadRequest(`${field} é obrigatório`);
    return undefined;
  }
  if (v === null) {
    if (required) throw new BadRequest(`${field} é obrigatório`);
    return null;
  }
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    throw new BadRequest(`${field} precisa estar no formato AAAA-MM-DD`);
  }
  return v;
}

/** Array de 7 booleans (domingo -> sábado). */
export function weekDays(body: Record<string, unknown>, field: string, required = true): boolean[] | undefined {
  const v = body[field];
  if (v === undefined) {
    if (required) throw new BadRequest(`${field} é obrigatório`);
    return undefined;
  }
  if (!Array.isArray(v) || v.length !== 7 || v.some((d) => typeof d !== 'boolean')) {
    throw new BadRequest(`${field} precisa ser um array de 7 booleans`);
  }
  return v as boolean[];
}

export const TASK_CATEGORIES = ['trabalho', 'faculdade', 'pessoal', 'academia'] as const;
export const EVENT_TYPES = ['reuniao', 'prova', 'entrega', 'faculdade', 'trabalho', 'pessoal'] as const;
export const EVENT_REPEATS = ['nenhum', 'diaria', 'semanal', 'quinzenal', 'mensal', 'mensal_ultimo', 'mensal_ultimo_util', 'anual'] as const;
export const EXPENSE_TYPES = ['fixo', 'variavel'] as const;
// 'livre' é treino sem divisão (natação, uma aula, algo improvisado). A
// coluna é varchar, então aceitar mais um valor não pede migração.
export const WORKOUT_DAYS = ['push', 'pull', 'legs', 'livre'] as const;

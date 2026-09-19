// Hash de senha com PBKDF2-SHA256 via Web Crypto.
//
// Por que PBKDF2 e não bcrypt/argon2: os dois são dependências nativas, que
// complicam o build serverless do Vercel. PBKDF2 está na Web Crypto, já vem no
// runtime, e com iterações altas é adequado — é o que o OWASP recomenda quando
// argon2/bcrypt não estão disponíveis.
//
// NUNCA guardar senha em texto puro, nem hash sem salt (senha igual daria hash
// igual, e uma rainbow table quebraria as duas de uma vez).

const ITERATIONS = 210_000; // recomendação OWASP 2023+ pra PBKDF2-SHA256
const KEY_BITS = 256;
const SALT_BYTES = 16;

const b64 = (buf: ArrayBuffer | Uint8Array) =>
  Buffer.from(buf instanceof Uint8Array ? buf : new Uint8Array(buf)).toString('base64');

const fromB64 = (s: string) => new Uint8Array(Buffer.from(s, 'base64'));

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    key,
    KEY_BITS,
  );
  return b64(bits);
}

/** Formato guardado: pbkdf2$<iterações>$<salt b64>$<hash b64> */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash = await derive(password, salt, ITERATIONS);
  return `pbkdf2$${ITERATIONS}$${b64(salt)}$${hash}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 1000) return false;

  const hash = await derive(password, fromB64(parts[2]), iterations);
  return timingSafeEqual(hash, parts[3]);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Token de sessão: sorteado aqui, e só o hash vai pro banco. */
export function newSessionToken(): string {
  return b64(crypto.getRandomValues(new Uint8Array(32))).replace(/[+/=]/g, '');
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Buffer.from(new Uint8Array(digest)).toString('hex');
}

/**
 * Hash de uma senha aleatória que ninguém conhece — nem quem gerou.
 *
 * Serve pro perfil criado por login social: a coluna `password_hash` continua
 * obrigatória, e o valor aqui não abre porta nenhuma, porque a senha de origem
 * é descartada no mesmo instante em que é criada.
 */
export async function randomPassword(): Promise<string> {
  return hashPassword(newSessionToken());
}

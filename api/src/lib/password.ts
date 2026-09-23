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

/**
 * Token de sessão: sorteado aqui, e só o hash vai pro banco.
 *
 * base64url em vez de base64 com os caracteres problemáticos REMOVIDOS. O
 *  de antes descartava bits do sorteio e produzia
 * tokens de comprimento variável; trocar por '-' e '_' preserva os 256 bits
 * inteiros e continua seguro pra usar em header e URL.
 */
export function newSessionToken(): string {
  return b64(crypto.getRandomValues(new Uint8Array(32)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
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

// Senha fraca demais pra proteger dado financeiro.
//
// A lista é curta de propósito: não é um dicionário, é o punhado de coisas que
// alguém digita quando quer se livrar do campo. O que realmente protege é o
// comprimento mínimo somado à trava de tentativas — senha longa não cai em
// força bruta, e a trava mata o chute.
const OBVIAS = [
  '12345678', '123456789', '1234567890', 'senha123', 'password', 'password1',
  'qwertyui', 'abcd1234', '11111111', '00000000', 'senhasenha',
];

export const SENHA_MINIMA = 8;

/**
 * Devolve a mensagem do problema, ou null se a senha serve.
 *
 * O mínimo subiu de 4 pra 8. Quatro caracteres são 10 mil combinações se forem
 * dígitos: um script vence isso em minutos, e o app guarda salário, saldo e
 * patrimônio.
 */
export function validarSenha(senha: string, nomeDoPerfil?: string): string | null {
  if (senha.length < SENHA_MINIMA) {
    return `a senha precisa ter pelo menos ${SENHA_MINIMA} caracteres`;
  }
  if (OBVIAS.includes(senha.toLowerCase())) {
    return 'essa senha é fácil demais de adivinhar';
  }
  if (nomeDoPerfil && senha.toLowerCase().includes(nomeDoPerfil.trim().toLowerCase())) {
    return 'a senha não pode conter o nome do perfil';
  }
  return null;
}

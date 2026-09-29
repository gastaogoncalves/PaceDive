// As regras de senha do servidor (api/src/lib/password.ts), conferidas AQUI
// antes de mandar: o dono tomou "Erro 400 da API: a senha não pode conter o
// nome do perfil" depois de digitar tudo. Agora o campo avisa enquanto digita.
// O servidor continua decidindo (senha.test confere que os dois concordam).

export const SENHA_MINIMA = 8;

// A mesma lista curta do servidor: o que se digita pra se livrar do campo.
const OBVIAS = [
  '12345678', '123456789', '1234567890', 'senha123', 'password', 'password1',
  'qwertyui', 'abcd1234', '11111111', '00000000', 'senhasenha',
];

export type ProblemaDaSenha = 'curta' | 'obvia' | 'tem-o-nome';

/** O que impede a senha de ser aceita, ou null se ela serve. */
export function problemaDaSenha(senha: string, nomeDoPerfil?: string | null): ProblemaDaSenha | null {
  if (senha.length < SENHA_MINIMA) return 'curta';
  if (OBVIAS.includes(senha.toLowerCase())) return 'obvia';
  const nome = nomeDoPerfil?.trim().toLowerCase();
  if (nome && senha.toLowerCase().includes(nome)) return 'tem-o-nome';
  return null;
}

/** O problema dito como gente. */
export function explicarProblema(p: ProblemaDaSenha, nomeDoPerfil?: string | null): string {
  if (p === 'curta') return `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`;
  if (p === 'obvia') return 'Essa senha é fácil demais de adivinhar. Tente outra.';
  return `A senha não pode ter o seu nome${nomeDoPerfil?.trim() ? ` ("${nomeDoPerfil.trim()}")` : ''} dentro dela.`;
}

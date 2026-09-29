import { validarSenha } from '../password';
import { problemaDaSenha } from '../../../../mobile/src/lib/senha';

// O app confere a senha antes de mandar (mobile/src/lib/senha.ts); quem decide
// é o servidor (validarSenha). Os dois têm que concordar — senão o app deixa
// passar e o servidor recusa (ou o contrário).

const falhas: string[] = [];
const conferir = (ok: boolean, msg: string) => {
  if (!ok) falhas.push(msg);
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${msg}`);
};

const casos: [string, string][] = [
  ['1234567', 'Gat'],
  ['12345678', 'Gat'],
  ['Password', 'Gat'],
  ['senhasenha', 'Ana'],
  ['gat12345', 'Gat'],
  ['MEUGATO99', 'gato'],
  ['Corrida#2026', 'Gat'],
  ['abcdefgh', ''],
  ['qwertyui', 'Gat'],
  ['pacedive2026', 'Gastão'],
];
for (const [senha, nome] of casos) {
  const servidor = validarSenha(senha, nome) === null;
  const app = problemaDaSenha(senha, nome) === null;
  conferir(servidor === app, `"${senha}" (perfil "${nome}"): servidor ${servidor ? 'aceita' : 'recusa'}, app ${app ? 'aceita' : 'recusa'}`);
}

console.log(`\n${falhas.length ? `${falhas.length} falha(s)` : 'tudo certo'}`);
process.exit(falhas.length ? 1 : 0);

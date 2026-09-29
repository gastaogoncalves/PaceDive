// Erros da API viram frases de gente — nada de "Erro 400 da API: {json}".

import { comoFrase, mensagemDeErro } from '../mensagemDeErro';
import { explicarProblema, problemaDaSenha } from '../senha';

let falhas = 0;
function igual<T>(obtido: T, esperado: T, descricao: string) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${descricao}${ok ? '' : `  esperado=${JSON.stringify(esperado)} obtido=${JSON.stringify(obtido)}`}`);
}
const j = (error: string) => JSON.stringify({ error });

console.log('--- mensagens ---');
igual(
  mensagemDeErro(400, j('a senha não pode conter o nome do perfil')),
  'A senha não pode conter o nome do perfil.',
  'o caso do print: recado vira frase (sem "Erro 400", sem JSON)',
);
igual(mensagemDeErro(404, j('not found')), 'Não encontrei isso. Talvez já tenha sido apagado.', '"not found" traduzido');
igual(mensagemDeErro(400, j('JSON inválido no corpo da requisição')).startsWith('O app mandou'), true, 'recado técnico traduzido');
igual(mensagemDeErro(500, j('erro interno')), 'O servidor teve um problema. Tente de novo em instantes.', '500 sem detalhe técnico');
igual(mensagemDeErro(502, '<html>Bad Gateway</html>'), 'O servidor teve um problema. Tente de novo em instantes.', 'HTML de erro não vai pra tela');
igual(mensagemDeErro(400, ''), 'Algo no que você preencheu não está certo. Confira e tente de novo.', '400 sem recado');
igual(mensagemDeErro(429, j('muitas tentativas; espere 5 min')), 'Muitas tentativas; espere 5 min.', '429 com o tempo do servidor');
igual(mensagemDeErro(503, j('essa função precisa de uma atualização no banco (falta criar uma coluna)')), 'Essa função precisa de uma atualização no banco (falta criar uma coluna).', '503 com recado');
igual(mensagemDeErro(418, ''), 'Não deu certo. Tente de novo.', 'status estranho: frase genérica');
igual(mensagemDeErro(400, j('amount é obrigatório')), 'O valor é obrigatório.', 'campo em código vira nome de gente');
igual(mensagemDeErro(400, j('date precisa estar no formato AAAA-MM-DD')), 'A data precisa estar no formato AAAA-MM-DD.', 'data');
igual(mensagemDeErro(400, j('fooBar precisa ser true ou false')), 'Um dos campos precisa ser true ou false.', 'campo desconhecido: "Um dos campos"');
igual(mensagemDeErro(400, j('setor inválido')), 'Setor inválido.', 'palavra em português fica');
igual(mensagemDeErro(400, j('id inválido: abc')), 'Não encontrei isso. Talvez já tenha sido apagado.', 'id inválido');
igual(comoFrase('já termina com ponto.'), 'Já termina com ponto.', 'não dobra o ponto');

console.log('--- senha (antes de mandar) ---');
igual(problemaDaSenha('gat12345', 'Gat'), 'tem-o-nome', 'senha com o nome do perfil');
igual(explicarProblema('tem-o-nome', 'Gat'), 'A senha não pode ter o seu nome ("Gat") dentro dela.', 'explicada com o nome');
igual(problemaDaSenha('1234567', 'Gat'), 'curta', '7 caracteres: curta');
igual(problemaDaSenha('12345678', 'Gat'), 'obvia', '12345678: óbvia');
igual(problemaDaSenha('Corrida#2026', 'Gat'), null, 'senha boa passa');

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

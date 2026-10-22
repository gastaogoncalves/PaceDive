// Roda todos os testes que não precisam de banco, um atrás do outro, e diz no
// fim quais falharam. É o que conferir antes de todo commit.
//
// Rodar: npm test            (da pasta api/)
//
// Ficam de fora os que falam com o banco de verdade (seguranca, idor) e o do
// parser de nota, que precisa de um arquivo real (NFCE_NOTA): esses rodam à
// mão, na máquina que tem DATABASE_URL.

import { spawnSync } from 'child_process';
import path from 'path';

const API = path.resolve(__dirname, '..');
const MOBILE = path.resolve(API, '..', 'mobile');

const TESTES = [
  // regras da API
  'src/lib/__tests__/acesso.test.ts',
  'src/lib/__tests__/colunas.test.ts',
  'src/lib/__tests__/classificador.test.ts',
  'src/lib/__tests__/cdi.test.ts',
  'src/lib/__tests__/vale.test.ts',
  'src/lib/__tests__/insights.test.ts',
  'src/lib/__tests__/parcelas.test.ts',
  'src/lib/__tests__/produto.test.ts',
  'src/lib/__tests__/feriados.test.ts',
  'src/lib/__tests__/relogio.test.ts',
  'src/lib/__tests__/amigos.test.ts',
  'src/lib/__tests__/notificacaoBanco.test.ts',
  'src/lib/__tests__/resumoArquivo.test.ts',
  'src/lib/__tests__/geocodificar.test.ts',
  'src/lib/__tests__/senha.test.ts',
  // a bateria de frases do dono (categoria, Nubank, nota fiscal)
  'src/lib/__tests__/bateria.test.ts',
  'src/lib/__tests__/semCategoria.test.ts',
  'src/lib/__tests__/conta.test.ts',
  // regras do app
  path.join(MOBILE, 'src/lib/__tests__/tonal.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/gotaNaBarra.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/remocao.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/escala.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/recorrencia.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/comandoTreino.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/comandoVoz.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/nfce.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/numero.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/parcelas.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/contador.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/lugares.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/mapa.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/mensagemDeErro.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/atualizacao.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/coresDeEvento.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/perfil.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/simulacao.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/compras.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/aguaFisica.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/widgetAgenda.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/fundoDoWidget.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/bordaQueBrilha.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/aneisDaHome.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/rotinaDoDia.test.ts'),
  path.join(MOBILE, 'src/lib/__tests__/sombraCinza.test.ts'),
  // a bateria de frases do dono (voz e treino)
  path.join(MOBILE, 'src/lib/__tests__/bateria.test.ts'),
];

const falharam: string[] = [];
for (const teste of TESTES) {
  const nome = path.relative(path.resolve(API, '..'), path.resolve(API, teste));
  const r = spawnSync('npx', ['tsx', teste], { cwd: API, encoding: 'utf8' });
  const ok = r.status === 0;
  if (!ok) falharam.push(nome);
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${nome}`);
  // A saída inteira só aparece quando falha — é quando ela serve.
  if (!ok) console.log(`${r.stdout}${r.stderr}`.trim().replace(/^/gm, '     '));
}

console.log(
  falharam.length === 0
    ? `\n${TESTES.length} arquivos de teste, todos passaram`
    : `\n${falharam.length} de ${TESTES.length} falharam: ${falharam.join(', ')}`,
);
process.exit(falharam.length === 0 ? 0 : 1);

import { alturaDaLinha, ALTURA_DO_SELO, BASE_DO_SELO, criarGota, roteiroDaGota, SELO_SAI_MS } from '../gotaNaBarra';

// A gota que sai da linha da barra: o que o dono aprovou na prévia.
//  - a linha quase não entra na barra (pediu "no máximo uma turbulência");
//  - o selo entra, a gota sobe até perto do lugar dele, e tudo termina.

const falhas: string[] = [];
const conferir = (ok: boolean, msg: string) => {
  if (!ok) falhas.push(msg);
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${msg}`);
};

function rodar(passoMs: number) {
  const avancar = criarGota();
  let desce = 0;
  let sobe = 0;
  let gotaMax = 0;
  let seloEm = -1;
  let fimEm = -1;
  for (let t = 0; t < 6000; t += passoMs) {
    const q = avancar(passoMs);
    for (let dx = -120; dx <= 120; dx += 1) {
      const y = alturaDaLinha(q, dx);
      desce = Math.max(desce, -y);
      sobe = Math.max(sobe, y);
    }
    gotaMax = Math.max(gotaMax, q.gotaY);
    if (q.selo && seloEm < 0) seloEm = t;
    if (q.fim) {
      fimEm = t;
      break;
    }
  }
  return { desce, sobe, gotaMax, seloEm, fimEm };
}

for (const passo of [16, 8, 33]) {
  const r = rodar(passo);
  console.log(`\n--- quadros de ${passo} ms ---`);
  conferir(r.desce <= 1.6, `a linha entra no máximo 1,6 px na barra (entrou ${r.desce.toFixed(2)})`);
  conferir(r.sobe >= 14 && r.sobe <= 16, `a linha levanta ~15 px (levantou ${r.sobe.toFixed(1)})`);
  conferir(r.gotaMax > ALTURA_DO_SELO && r.gotaMax < ALTURA_DO_SELO + 20, `a gota passa do ponto do selo e volta (${r.gotaMax.toFixed(1)})`);
  conferir(r.seloEm > 500 && r.seloEm < 1100, `o selo entra depois de a gota soltar (${r.seloEm} ms)`);
  conferir(r.fimEm > 0 && r.fimEm < 3000, `a animação termina (${r.fimEm} ms)`);
}

// Um quadro com tempo negativo (relógio que volta) não pode andar pra trás.
const avancar = criarGota();
const a = avancar(50);
const b = avancar(-500);
conferir(b.altura === a.altura || Math.abs(b.altura - a.altura) < 1, 'tempo negativo não faz a animação voltar');

// O roteiro (o que vai pro motor nativo): tempos crescentes de 0 a 1,
// começa e termina com a linha reta, e o selo entra no meio.
console.log('\n--- roteiro ---');
const r = roteiroDaGota();
const crescente = r.tempos.every((x, i) => i === 0 || x > r.tempos[i - 1]);
conferir(crescente && r.tempos[0] === 0 && r.tempos[r.tempos.length - 1] === 1, `tempos crescentes de 0 a 1 (${r.tempos.length} amostras)`);
const reta = (q: (typeof r.quadros)[number]) => [-60, -20, 0, 20, 60].every((dx) => Math.abs(alturaDaLinha(q, dx)) < 0.05) && q.raio === 0;
conferir(reta(r.quadros[0]) && reta(r.quadros[r.quadros.length - 1]), 'começa e termina com a linha reta e sem gota');
conferir(r.seloEm > 500 && r.seloEm < r.duracao, `o selo entra no meio (${r.seloEm} de ${r.duracao} ms)`);
conferir(r.quadros.some((q) => q.raio > 5), 'a gota aparece no roteiro');
const naTela = r.seloSai + SELO_SAI_MS - r.seloEm;
conferir(naTela >= 1800 && naTela <= 2200, `o selo fica ~2 s na tela (${naTela} ms)`);
// A volta: depois de o selo sair, a linha sobe até ele e recolhe — SEM
// bolinha por cima do número (o dono viu uma e pediu pra tirar).
const iSai = r.tempos.findIndex((x) => x * r.duracao >= r.seloSai);
const volta = r.quadros.slice(iSai);
conferir(volta.some((q) => q.altura > 10), 'na volta a linha sobe até o selo');
const porCima = volta.filter((q) => q.raio > 0.3 && q.gotaY > BASE_DO_SELO + 2);
conferir(porCima.length === 0, `na volta nenhuma bolinha aparece em cima do selo (${porCima.length} quadros)`);
conferir(volta.some((q) => q.onda > 1), 'na chegada a linha balança');
let desceVolta = 0;
for (const q of volta) for (let dx = -120; dx <= 120; dx++) desceVolta = Math.max(desceVolta, -alturaDaLinha(q, dx));
conferir(desceVolta <= 2.1, `na volta a linha não mergulha na barra (${desceVolta.toFixed(2)} px)`);

console.log(`\n${falhas.length ? `${falhas.length} falha(s)` : 'tudo certo'}`);
process.exit(falhas.length ? 1 : 0);

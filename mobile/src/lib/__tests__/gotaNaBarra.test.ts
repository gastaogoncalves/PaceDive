import { alturaDaLinha, ALTURA_DO_SELO, criarGota } from '../gotaNaBarra';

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

console.log(`\n${falhas.length ? `${falhas.length} falha(s)` : 'tudo certo'}`);
process.exit(falhas.length ? 1 : 0);

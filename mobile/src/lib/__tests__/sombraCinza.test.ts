// O "elemento cinza" do Android (veja SEM_SOMBRA_CINZA em lib/movimento.ts):
// animação de layout com transparência faz a sombra dos cartões aparecer por
// dentro deles. Toda animação de layout passa por `animarLayout`.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const raiz = path.join(__dirname, '../..');
const arquivos: string[] = [];
const andar = (d: string) => {
  for (const n of readdirSync(d)) {
    const p = path.join(d, n);
    if (statSync(p).isDirectory()) {
      if (n !== '__tests__') andar(p);
    } else if (/\.tsx?$/.test(n)) arquivos.push(p);
  }
};
andar(raiz);

let falhas = 0;
for (const p of arquivos) {
  if (p.endsWith(path.join('lib', 'movimento.ts'))) continue;
  const s = readFileSync(p, 'utf8');
  if (/LayoutAnimation\.(configureNext|Presets|create)/.test(s)) {
    falhas++;
    console.log(`ERRO ${path.relative(raiz, p)} anima layout sem animarLayout()`);
  }
}
console.log(`${falhas ? 'ERRO' : 'OK  '} ${arquivos.length} arquivos sem LayoutAnimation com transparência`);
if (falhas) process.exit(1);

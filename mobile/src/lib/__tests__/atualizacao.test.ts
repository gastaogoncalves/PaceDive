// Tamanho e tempo da atualização: só conta o que é novo, e a estimativa de
// espera sai da velocidade medida.

import {
  estimarSegundos,
  formatarBytes,
  formatarEspera,
  tamanhoDoDownload,
  type Pacote,
} from '../atualizacao';

let falhas = 0;
function igual<T>(obtido: T, esperado: T, descricao: string) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'ERRO'} ${descricao}${ok ? '' : `  esperado=${JSON.stringify(esperado)} obtido=${JSON.stringify(obtido)}`}`);
}

const pacote: Pacote = {
  launchAsset: { hash: 'bundle-novo' },
  assets: [{ hash: 'fonte' }, { hash: 'icone' }, { hash: 'imagem-nova' }],
  bytes: { 'bundle-novo': 3_200_000, fonte: 400_000, icone: 1_300_000, 'imagem-nova': 50_000 },
};

console.log('--- o que vai baixar ---');
igual(
  tamanhoDoDownload(pacote, ['bundle-velho', 'fonte', 'icone']),
  { bytes: 3_250_000, exato: true },
  'só o bundle e a imagem nova: o resto o app já tem',
);
igual(
  tamanhoDoDownload(pacote, []),
  { bytes: 4_950_000, exato: false },
  'sem saber o que está instalado, conta tudo e avisa que é teto',
);
igual(
  tamanhoDoDownload({ ...pacote, bytes: {} }, ['fonte']),
  { bytes: 0, exato: true },
  'servidor antigo, sem tamanhos: zero em vez de quebrar',
);

console.log('\n--- formatos ---');
igual(formatarBytes(850_000), '850 KB', 'quilobytes');
igual(formatarBytes(3_250_000), '3,3 MB', 'megabytes com vírgula');
igual(formatarBytes(200), '1 KB', 'nunca mostra 0 KB');
igual(formatarEspera(0.4), 'menos de 1 s', 'instantâneo');
igual(formatarEspera(4.4), 'cerca de 4 s', 'segundos');
igual(formatarEspera(95), 'cerca de 2 min', 'minutos');

console.log('\n--- estimativa ---');
{
  // 256 KB em 200 ms depois de 100 ms de latência: ~1,28 MB/s.
  const m = { bytes: 256_000, latenciaMs: 100, transferenciaMs: 200 };
  const s = estimarSegundos(3_200_000, m);
  igual(Math.round(s * 10) / 10, 2.6, '3,2 MB a 1,28 MB/s + uma latência ≈ 2,6 s');
  igual(estimarSegundos(6_400_000, m) > s, true, 'o dobro de bytes demora mais');
  // Rede rápida demais pra medir a transferência: usa a amostra inteira.
  const rapida = { bytes: 256_000, latenciaMs: 40, transferenciaMs: 5 };
  igual(estimarSegundos(3_200_000, rapida) > 0.5, true, 'medição curta demais não vira estimativa absurda');
}

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);

// react-dom vem com o react-native-web (sem tipos no projeto).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { flushSync } = require('react-dom') as { flushSync: (f: () => void) => void };

// Revelação em círculo no site: o navegador fotografa a página sozinho
// (View Transitions) e o tema novo aparece dentro de um círculo que cresce a
// partir do botão — textos parados, só a cor muda. Navegador sem o recurso:
// null, e fica a mistura de cores.

let estiloPosto = false;
function porEstilo() {
  if (estiloPosto) return;
  estiloPosto = true;
  const s = document.createElement('style');
  // Sem o esmaecer padrão: a tela velha fica parada e a nova entra no círculo.
  s.textContent =
    '::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal}' +
    '::view-transition-new(root){z-index:2}';
  document.head.appendChild(s);
}

type ComTransicao = Document & {
  startViewTransition?: (f: () => void) => { ready: Promise<void>; finished: Promise<void> };
};

export function revelarNaWeb(trocar: () => void, x: number, y: number, raio: number, ms: number): Promise<void> | null {
  const doc = document as ComTransicao;
  if (typeof doc.startViewTransition !== 'function') return null;
  porEstilo();
  const t = doc.startViewTransition(() => flushSync(trocar));
  t.ready
    .then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
        { duration: ms, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    })
    .catch(() => {});
  return t.finished.catch(() => {});
}

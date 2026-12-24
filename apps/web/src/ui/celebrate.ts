/** Confete de uma conquista de verdade (doc 45). Só enfeita: não segura toque e some sozinho. */
const COLORS = ['#e5bc4b', '#f3d27a', '#f2f4f7', '#6bd39a', '#8fb4ea'];
export function celebrate(size: 'pequeno' | 'grande' = 'grande') {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) return;
  document.querySelector('.confetti')?.remove();
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  // Na partida deitada, o confete cai para o mesmo lado do jogo.
  const home = document.querySelector<HTMLElement>('.turned') ?? document.body;
  const w = home === document.body ? innerWidth : home.clientWidth;
  const h = home === document.body ? innerHeight : home.clientHeight;
  const n = size === 'grande' ? 44 : 18;
  home.append(layer);
  const runs = Array.from({ length: n }, (_, i) => {
    const p = document.createElement('i');
    p.style.background = COLORS[i % COLORS.length]!;
    if (i % 3 === 0) p.style.borderRadius = '50%';
    layer.append(p);
    // Sobe em leque a partir do centro e depois cai devagar.
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const push = (0.45 + Math.random() * 0.55) * Math.min(w, h) * (size === 'grande' ? 0.75 : 0.45);
    const x = Math.cos(angle) * push;
    const y = Math.sin(angle) * push;
    const turn = (Math.random() - 0.5) * 900;
    return p.animate(
      [
        { transform: 'translate(0, 0) scale(0.4)', opacity: 1, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)' },
        {
          transform: `translate(${x}px, ${y}px) rotate(${turn / 2}deg)`,
          opacity: 1,
          offset: 0.35,
          easing: 'ease-in',
        },
        { transform: `translate(${x * 1.25}px, ${y + h * 0.55}px) rotate(${turn}deg)`, opacity: 0 },
      ],
      { duration: 1500 + Math.random() * 700, fill: 'forwards' },
    ).finished;
  });
  void Promise.allSettled(runs).then(() => layer.remove());
}

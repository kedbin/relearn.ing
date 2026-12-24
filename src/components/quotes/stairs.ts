import { read, money, TOP } from './model';
import type { StairScene } from './stairs-scene';

const HOP = 0.44; // seconds a step

const webgl = () => {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
};

class QuoteStairs extends HTMLElement {
  private abort?: AbortController;
  private scene?: StairScene;

  connectedCallback() {
    this.abort?.abort();
    const { signal } = (this.abort = new AbortController());
    const $ = <T extends Element = HTMLElement>(s: string) => this.querySelector<T>(s)!;
    const stage = $('[data-stage]'), hint = $('[data-hint]');
    const down = $<HTMLButtonElement>('[data-down]'), up = $<HTMLButtonElement>('[data-up]');
    const chips = [...this.querySelectorAll<HTMLButtonElement>('[data-at]')];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');

    let target = TOP, from = TOP, to = TOP, t = 1, settle = 1, moved = false;
    let raf = 0, last = 0, inView = true;

    const words = () => {
      const r = read(target);
      $('[data-job]').textContent = money(r.job); $('[data-own]').textContent = money(r.own);
      for (const side of ['job', 'own']) $(`[data-side=${side}]`).toggleAttribute('data-ahead', r.ahead === side);
      $('[data-place]').textContent = `${r.place}.`; $('[data-line]').textContent = r.line;
      chips.forEach((c, i) => c.setAttribute('aria-pressed', String(i === target)));
      down.disabled = target === 0; up.disabled = target === TOP;
      this.dataset.step = String(target);
      hint.hidden = moved && target !== 2 && target !== TOP;
      hint.textContent = target === TOP ? 'Walk down' : 'Here the job wins';
    };
    const draw = () => this.scene?.render({ from, to, t, settle });
    const rest = () => { from = to = target; t = settle = 1; draw(); };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const rush = Math.max(1, Math.abs(target - to) * 0.9 + 1);
      if (t < 1) { t = Math.min(1, t + (dt / HOP) * rush); if (t === 1) settle = 0; }
      else if (to !== target) { from = to; to += Math.sign(target - to); t = 0; }
      else if (settle < 1) settle = Math.min(1, settle + dt / 0.32);
      draw();
      if (t < 1 || to !== target || settle < 1) raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!this.scene) return;
      if (reduced.matches) { rest(); return; }
      if (raf || !inView || document.hidden) return;
      last = performance.now(); raf = requestAnimationFrame(frame);
    };
    const sleep = () => { cancelAnimationFrame(raf); raf = 0; };
    const go = (step: number) => { target = Math.max(0, Math.min(TOP, step)); moved = true; words(); wake(); };

    down.addEventListener('click', () => go(target - 1), { signal });
    up.addEventListener('click', () => go(target + 1), { signal });
    chips.forEach((c, i) => c.addEventListener('click', () => go(i), { signal }));
    stage.addEventListener('keydown', (e) => {
      const way = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
      if (way) { e.preventDefault(); go(target + way); }
    }, { signal });
    stage.addEventListener('click', (e) => {
      const r = stage.getBoundingClientRect();
      go(target + (e.clientX - r.left < r.width * 0.6 ? -1 : 1));
    }, { signal });
    document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : wake()), { signal });
    signal.addEventListener('abort', sleep);
    words();
    if (!webgl()) return;

    let loading = false;
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (!inView) { sleep(); return; }
      if (this.scene) { wake(); return; }
      if (loading) return;
      loading = true;
      void import('./stairs-scene').then(({ createStairs }) => {
        if (signal.aborted) return;
        this.scene = createStairs(stage);
        this.dataset.ui = '3d';
        rest();
      }).catch(() => { delete this.dataset.ui; });
    }, { rootMargin: '300px' });
    io.observe(stage);
    const ro = new ResizeObserver(() => { this.scene?.resize(); draw(); });
    ro.observe(stage);
    let dark = document.documentElement.classList.contains('dark');
    const theme = new MutationObserver(() => {
      if (dark === document.documentElement.classList.contains('dark')) return;
      dark = !dark; this.scene?.refreshTheme(); draw();
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    signal.addEventListener('abort', () => { io.disconnect(); ro.disconnect(); theme.disconnect(); });
  }

  disconnectedCallback() { this.abort?.abort(); this.scene?.dispose(); this.scene = undefined; delete this.dataset.ui; }
}

customElements.get('quote-stairs') || customElements.define('quote-stairs', QuoteStairs);

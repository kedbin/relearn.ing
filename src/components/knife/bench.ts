import {
  start, saw, hone, total, finished, isSharp, strokesPerPiece, neverStopping, sharpenFirst, wasted, clock, spell,
  FULL_EDGE, PASS, type Bench, type Step,
} from './model';
import type { BenchScene, View } from './scene';

const REACH = 0.42;      // share of the stage width that makes one full stroke
const AUTO = 5.5;        // strokes a second when a button or key does the work
const RUSH = 26;         // strokes a second while finishing the job
const OPEN = 0.2, REST = 0.26, LEAVE = 0.2, ARRIVE = 0.26; // seconds

const webgl = () => {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
};
const ease = (from: number, to: number, rate: number, dt: number) => (Math.abs(to - from) < 0.0015 ? to : from + (to - from) * (1 - Math.exp(-rate * dt)));
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

class KnifeBench extends HTMLElement {
  private abort?: AbortController;
  private scene?: BenchScene;

  connectedCallback() {
    this.abort?.abort();
    const abort = (this.abort = new AbortController());
    const { signal } = abort;
    const $ = <T extends Element = HTMLElement>(s: string) => this.querySelector<T>(s)!;
    const $$ = <T extends Element = HTMLButtonElement>(s: string) => [...this.querySelectorAll<T>(s)];
    const stage = $('[data-stage]'), say = $('[data-say]'), hint = $('[data-hint]');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');

    let bench = start(15);
    let place: 'board' | 'stone' = 'board';
    let part = 0;            // share of the current stroke already made
    let queued = 0;          // strokes asked for by buttons and keys
    let rush = false;
    let slide = 0.6, way = -1;
    let cutAt = -1;          // clock time of the last finished piece, or -1
    let time = 0, last = 0, raf = 0, inView = true, dragging = false, touchedAt = -9;
    let rag = 1;
    const seen = { stone: 0, slide: 0.6, dull: 1, hover: 1, press: 0, shear: 0, depth: 0, slurry: 0, glint: -1, tremble: 0 };

    const still = () => reduced.matches || !this.scene;
    const left = () => bench.job - bench.cut;

    // ── Words and bars ───────────────────────────────────────────────
    const ribbon = () => {
      const spent = total(bench), never = neverStopping(bench.job), first = sharpenFirst(bench.job);
      const scale = Math.max(never, first, spent);
      const you = $('[data-you]');
      you.replaceChildren(...bench.timeline.map((s) => {
        const i = document.createElement('i');
        i.dataset.kind = s.kind; i.style.width = `${(s.seconds / scale) * 100}%`;
        return i;
      }));
      $<HTMLElement>('[data-never]').style.width = `${(never / scale) * 100}%`;
      const ghost = $('[data-never]');
      if (ghost.childElementCount !== bench.job) ghost.replaceChildren(...Array.from({ length: bench.job }, () => document.createElement('i')));
      $('[data-never-time]').textContent = clock(never);
      $('[data-time]').textContent = clock(spent);
      $('[data-count]').textContent = `${bench.cut} of ${bench.job} cut`;
    };

    const controls = () => {
      const done = finished(bench), atStone = place === 'stone';
      $('[data-act]').textContent = done ? 'Run it again' : atStone ? (isSharp(bench) ? 'Keep honing' : 'One pass · 30 s') : 'Saw · 10 s';
      const swap = $<HTMLButtonElement>('[data-swap]');
      swap.textContent = atStone ? 'Back to cutting' : isSharp(bench) ? 'Hone it more' : bench.edge ? 'Keep sharpening' : 'Sharpen · 3 min';
      swap.disabled = done;
      $('[data-act]').classList.toggle('primary', done || (atStone ? !isSharp(bench) : isSharp(bench) || bench.cut < 2));
      swap.classList.toggle('primary', !done && (atStone ? isSharp(bench) : !isSharp(bench) && bench.cut >= 2));
      const finish = $<HTMLButtonElement>('[data-finish]');
      finish.disabled = done || rush || atStone || bench.cut === 0;
      $$('[data-job]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.job) === bench.job)));
      $$<HTMLElement>('[data-notch]').forEach((n, i) => n.toggleAttribute('data-on', i < bench.edge));
      this.dataset.place = place; this.dataset.cut = String(bench.cut); this.dataset.edge = String(bench.edge);
      this.dataset.state = done ? 'done' : rush ? 'rush' : 'open';
      hint.hidden = rush;
      hint.textContent = done ? (bench.job === 15 ? 'Now try it with one thigh left' : bench.job === 1 ? 'Now try it with fifteen' : 'Try a different tray')
        : atStone ? (isSharp(bench) ? 'It’s sharp. Back to cutting' : `Drag to hone · ${FULL_EDGE - bench.edge} to go`)
        : bench.cut === 0 && !bench.strokes && !bench.edge ? 'Drag side to side to cut'
        : isSharp(bench) ? 'One sweep each'
        : bench.cut >= 2 ? `${left()} to go. Tap the stone?` : 'Keep sawing';
    };

    const verdict = () => {
      const spent = total(bench), never = neverStopping(bench.job), gap = never - spent, extra = wasted(bench);
      const n = bench.job === 1 ? 'One thigh' : `${bench.job} thighs`;
      if (!bench.edge) {
        const could = never - sharpenFirst(bench.job);
        return could > 0 ? `${n}, ${clock(spent)}, all of it on a dull blade. Three minutes at the stone first would have saved ${spell(could)}.`
          : could === 0 ? `${n}, ${clock(spent)}. Sharpening first would have taken exactly as long. This is the break-even point.`
          : `${n}, ${clock(spent)}. Good call. Sharpening first would have taken ${spell(could)} longer.`;
      }
      const yak = extra ? ` ${spell(extra)} of that went into a blade that was already sharp.` : '';
      if (gap > 0) return `${n}, ${clock(spent)}, stone included. That’s ${spell(gap)} faster than never stopping.${yak}`;
      if (gap === 0) return `${n}, ${clock(spent)}. A dead heat with never stopping.${yak}`;
      return `${n}, ${clock(spent)}. That’s ${spell(gap)} slower than just cutting. Lovely edge, nothing left to cut.${yak}`;
    };

    const tell = (event: Step['event']) => {
      const n = left();
      if (event === 'finished') say.textContent = verdict();
      else if (event === 'piece' && !rush) {
        say.textContent = isSharp(bench) ? `One sweep, ten seconds. ${n} to go.`
          : bench.cut === 1 ? `That took ${clock(total(bench))}. ${n} to go.`
          : `${clock(strokesPerPiece(bench.edge) * 10)} for that one too. ${n} to go. The stone would cost three minutes.`;
      } else if (event === 'honed') say.textContent = `A pass costs ${PASS} seconds. The next piece now needs ${strokesPerPiece(bench.edge)} ${strokesPerPiece(bench.edge) === 1 ? 'stroke' : 'strokes'}, not 7.`;
      else if (event === 'sharp') say.textContent = `Sharp. One stroke a piece from here, and ${n} to go. Feel the difference.`;
      else if (event === 'wasted') say.textContent = `It was already sharp. ${spell(wasted(bench))} spent, and it cuts exactly the same. This is the yak.`;
    };

    const refresh = (event: Step['event'] = 'none') => { ribbon(); controls(); tell(event); };

    // ── Work ─────────────────────────────────────────────────────────
    const busy = () => cutAt >= 0 && time - cutAt < OPEN + REST;
    const stroke = () => {
      const before = strokesPerPiece(bench.edge);
      const step = place === 'stone' ? hone(bench) : saw(bench);
      bench = step.bench;
      if (step.event === 'piece' || step.event === 'finished') {
        rag = (before - 1) / FULL_EDGE; cutAt = time; seen.depth = 1; queued = rush ? queued : 0;
        if (finished(bench)) rush = false;
      }
      if (step.event === 'sharp') { seen.glint = still() ? -1 : 0; queued = 0; }
      refresh(step.event);
    };
    /** Adds work, measured in strokes, from a drag or from the queue. */
    const work = (amount: number) => {
      if (finished(bench) || (place === 'board' && busy())) return;
      part += amount;
      while (part >= 1 && !finished(bench)) { part -= 1; stroke(); if (place === 'board' && busy()) { part = 0; break; } }
    };

    const depth = () => clamp((bench.strokes + part) / strokesPerPiece(bench.edge), 0, 0.97);
    const pieceView = (): View['piece'] => {
      const grip = { press: seen.press, shear: seen.shear };
      if (cutAt >= 0) {
        const t = (time - cutAt) / (rush ? 3 : 1);
        const gone = finished(bench) ? 0 : clamp((t - OPEN - REST) / LEAVE, 0, 1);
        if (gone < 1) return { depth: 1, press: 0, shear: 0, rag, arrive: 1, open: still() ? 1 : clamp(t / OPEN, 0, 1), leave: gone, shown: true };
        const come = clamp((t - OPEN - REST - LEAVE) / ARRIVE, 0, 1);
        if (come < 1) return { depth: 0, press: 0, shear: 0, rag: 0, arrive: come, open: 0, leave: 0, shown: true };
      }
      return { depth: seen.depth, ...grip, rag: 0, arrive: 1, open: 0, leave: 0, shown: true };
    };
    const draw = () => this.scene?.render({
      stone: seen.stone, slide: seen.slide, dull: seen.dull, hover: seen.hover, tremble: seen.tremble, piece: pieceView(),
      waiting: Math.max(0, left() - 1), slurry: seen.slurry, glint: seen.glint,
    });

    /** Without animation every press lands at once. */
    const settle = () => {
      part = 0; queued = 0;
      Object.assign(seen, {
        stone: place === 'stone' ? 1 : 0, slide, dull: 1 - Math.min(1, bench.edge / FULL_EDGE), hover: bench.strokes ? 0 : 1, glint: -1, tremble: 0,
        press: bench.strokes ? 0.7 * (1 - bench.edge / FULL_EDGE) : 0, shear: 0, depth: depth(), slurry: Math.min(1, bench.edge / FULL_EDGE),
      });
      if (cutAt >= 0 && !finished(bench)) cutAt = -1;
      draw();
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now; time += dt;
      const dullness = 1 - Math.min(1, bench.edge / FULL_EDGE);
      if (rush && !finished(bench)) queued = Math.max(queued, 1);
      const before = slide;
      if (queued > 0 && !(place === 'board' && busy() && !rush)) {
        const step = Math.min(queued, dt * (rush ? RUSH : AUTO));
        queued -= step;
        if (queued < 1e-4) queued = 0;
        slide += way * step * 2;
        if (Math.abs(slide) >= 1) { slide = clamp(slide, -1, 1); way = -way; }
        if (rush) cutAt = -1;
        work(queued === 0 ? step + 1e-3 : step);
        touchedAt = time;
      }
      if (cutAt >= 0 && time - cutAt > (OPEN + REST + LEAVE + ARRIVE) && !finished(bench)) cutAt = -1;

      const engaged = place === 'board' && !busy() && !finished(bench) && cutAt < 0 && (bench.strokes > 0 || part > 0.02);
      const moving = time - touchedAt < 0.12;
      seen.stone = ease(seen.stone, place === 'stone' ? 1 : 0, 7, dt);
      seen.hover = ease(seen.hover, engaged || place === 'stone' ? 0 : 1, 16, dt);
      seen.depth = engaged ? ease(seen.depth, depth(), 22, dt) : 0;
      seen.press = ease(seen.press, engaged ? (moving ? 1 : 0.72) * dullness : 0, 18, dt);
      // A dull edge catches: the blade lags the hand, drags the top of the piece along, then slips.
      const drag = (slide - before) + (slide - seen.slide);
      const grab = engaged ? clamp(seen.shear + drag * 0.24 * dullness, -0.5, 0.5) : 0;
      seen.shear = Math.abs(grab) > 0.46 ? grab * 0.3 : ease(grab, 0, moving ? 5 : 12, dt);
      seen.tremble = moving && engaged ? dullness * Math.sin(time * 62) : 0;
      seen.slide = ease(seen.slide, slide, engaged ? 30 - 18 * dullness : 30, dt);
      seen.dull = ease(seen.dull, dullness, 9, dt);
      seen.slurry = ease(seen.slurry, Math.min(1, (bench.edge + (place === 'stone' ? part : 0)) / FULL_EDGE), 9, dt);
      if (seen.glint >= 0) { seen.glint += dt * 1.7; if (seen.glint > 1) seen.glint = -1; }
      draw();

      const resting = !dragging && !queued && !rush && cutAt < 0 && seen.glint < 0 && !moving
        && seen.stone === (place === 'stone' ? 1 : 0) && seen.slide === slide && seen.dull === dullness
        && seen.shear === 0 && (seen.hover === 0 || seen.hover === 1) && (!engaged || seen.depth === depth());
      const shown = finished(bench) && time - cutAt > 0.8 && seen.stone === 0 && seen.hover === 1 && !dragging;
      if (!resting && !shown) wake(false);
    };
    const wake = (fresh = true) => {
      if (raf || still() || !inView || document.hidden) return;
      if (fresh) last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const sleep = () => { cancelAnimationFrame(raf); raf = 0; };

    const press = () => {
      if (finished(bench)) return;
      if (rush) return;
      if (still()) { slide = -slide; stroke(); settle(); return; }
      queued = Math.min(3, queued + 1); wake();
    };
    const go = (to: 'board' | 'stone') => {
      if (to === place || finished(bench)) return;
      place = to; part = 0; queued = 0; rush = false;
      if (to === 'stone') say.textContent = isSharp(bench) ? 'It’s sharp already. Every extra pass costs 30 seconds.' : 'Six passes, 30 seconds each. Drag the blade along the stone.';
      else if (bench.edge) say.textContent = isSharp(bench) ? 'Now cut. One sweep.' : `Better, not sharp: ${strokesPerPiece(bench.edge)} strokes a piece.`;
      if (!isSharp(bench) || to === 'board') cutAt = -1;
      controls();
      if (still()) settle(); else wake();
    };
    const reset = (job: number) => {
      bench = start(job); place = 'board'; part = 0; queued = 0; rush = false; cutAt = -1; slide = 0.6; way = -1;
      say.textContent = job === 1 ? 'One thigh left, and a dull knife. Do you sharpen?' : job === 3 ? 'Three thighs left, and a dull knife. Close call.' : 'Fifteen thighs, and a knife that hasn’t been sharpened in a long time.';
      refresh();
      if (still()) settle(); else wake();
    };

    // ── Input ────────────────────────────────────────────────────────
    $('[data-act]').addEventListener('click', () => (finished(bench) ? reset(bench.job) : press()), { signal });
    $('[data-swap]').addEventListener('click', () => go(place === 'stone' ? 'board' : 'stone'), { signal });
    $('[data-finish]').addEventListener('click', () => {
      if (still()) { while (!finished(bench)) stroke(); settle(); return; }
      rush = true; controls(); say.textContent = 'Finishing the tray with the knife as it is…'; wake();
    }, { signal });
    $('[data-reset]').addEventListener('click', () => reset(bench.job), { signal });
    $$('[data-job]').forEach((b) => b.addEventListener('click', () => reset(Number(b.dataset.job)), { signal }));

    let px = 0, moved = 0;
    stage.addEventListener('pointerdown', (e) => {
      if (e.button || !this.scene) return;
      dragging = true; px = e.clientX; moved = 0;
      stage.setPointerCapture(e.pointerId);
      wake();
    }, { signal });
    stage.addEventListener('pointermove', (e) => {
      if (!dragging || rush) return;
      const dx = e.clientX - px; px = e.clientX; moved += Math.abs(dx);
      if (moved < 5 || !dx) return;
      const next = clamp(slide + (dx / (stage.clientWidth * REACH)) * 2, -1, 1), went = Math.abs(next - slide) / 2;
      slide = next; way = dx > 0 ? 1 : -1; touchedAt = time;
      work(went);
      if (still()) { const keepPart = part; settle(); part = keepPart; }
      wake();
    }, { signal });
    const lift = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (e.type === 'pointerup' && moved < 5 && this.scene) {
        if (place === 'board' && this.scene.hit(e.clientX, e.clientY) === 'stone') go('stone'); else press();
      }
      wake();
    };
    stage.addEventListener('pointerup', lift, { signal });
    stage.addEventListener('pointercancel', lift, { signal });
    stage.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); press(); }
      else if (e.key === 's' || e.key === 'S') go(place === 'stone' ? 'board' : 'stone');
    }, { signal });

    // ── Life cycle ───────────────────────────────────────────────────
    $('[data-nojs]').hidden = true;
    this.dataset.ui = 'controls';
    refresh();
    document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : wake()), { signal });
    reduced.addEventListener('change', () => { sleep(); rush = false; controls(); if (still()) settle(); else wake(); }, { signal });
    signal.addEventListener('abort', sleep);
    if (!webgl()) { this.dataset.ui = 'flat'; return; }

    let loading = false;
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (!inView) { sleep(); return; }
      if (this.scene) { wake(); return; }
      if (loading) return;
      loading = true;
      void import('./scene').then(({ createBench }) => {
        if (signal.aborted) return;
        this.scene = createBench(stage);
        this.dataset.ui = '3d';
        settle();
      }).catch(() => { this.dataset.ui = 'flat'; });
    }, { rootMargin: '300px' });
    io.observe(stage);
    const ro = new ResizeObserver(() => { if (this.scene) { this.scene.resize(); draw(); } });
    ro.observe(stage);
    let dark = document.documentElement.classList.contains('dark');
    const theme = new MutationObserver(() => {
      if (dark === document.documentElement.classList.contains('dark')) return;
      dark = !dark; this.scene?.refreshTheme(); draw();
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    signal.addEventListener('abort', () => { io.disconnect(); ro.disconnect(); theme.disconnect(); });
  }

  disconnectedCallback() {
    this.abort?.abort();
    this.scene?.dispose();
    this.scene = undefined;
  }
}

customElements.get('knife-bench') || customElements.define('knife-bench', KnifeBench);

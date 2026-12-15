import { domains } from './data';
import {
  initial, tick, enter, clear, stumble, payout, leave, buildEnvelope, canEnter, level, stalled, slimeSize,
  hurdleCount, craftSpeed, trapGain, MAX_LEVEL, PER_LEVEL, PAYOUT_EVERY,
  ZONES, RING, WIDE, NARROW, type World, type Zone, type Event, type Step,
} from './sim';
import type { View, WorldScene } from './scene';
import { caption, fmt } from './world-captions';

const WALK = 8;           // units per second
const JUMP = 0.56;        // seconds in the air
const LEAD = 0.28;        // a jump pressed this early still counts (forgiving timing)
const ZOOM_IN = 0.62;
const TAU = Math.PI * 2;

function webgl() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
const ease = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt));
const wrap = (a: number) => ((a % TAU) + TAU) % TAU;

type Mode = 'idle' | 'walk' | 'orbit';

class LoopWorld extends HTMLElement {
  private abort?: AbortController;
  private scene?: WorldScene;

  connectedCallback() {
    this.abort?.abort();
    const abort = (this.abort = new AbortController());
    const { signal } = abort;
    const $ = <T extends Element = HTMLElement>(s: string) => this.querySelector<T>(s)!;
    const $$ = <T extends Element = HTMLButtonElement>(s: string) => [...this.querySelectorAll<T>(s)];
    const stage = $('[data-stage]');
    const say = $('[data-caption]');
    const warn = $('[data-warn]');
    const pop = $('[data-pop]');
    const hint = $('[data-hint]');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');

    const layout = stage.clientWidth < 560 ? NARROW : WIDE;
    const { centers: C, bounds: B } = layout;
    let dress = domains[0].dress;
    let world = initial();
    let mode: Mode = 'idle';
    let pending: Zone | null = null;
    const slime = { x: C.start.x, z: C.start.z, y: 0, tx: C.start.x, tz: C.start.z, angle: 0, heading: Math.PI, squash: 0, air: 0, blink: 0 };
    const focus = { x: 0, z: 0, zoom: 1 };
    let belt = 0, spin = 0, coins = 0, crateAge = 9, lastCrate = 0, clock = 0, payClock = 0, orbitStart = 0;
    let queued = 0;   // a jump pressed just before landing
    let wobble: number[] = [];
    let pulse: View['pulse'] = null, dust: View['dust'] = null;
    let last = performance.now(), raf = 0, inView = true, payTimer = 0;
    const animated = () => !!this.scene && !reduced.matches;

    this.dataset.ui = 'controls';
    $('[data-nojs]').hidden = true;

    const hurdleAngles = () => {
      const n = hurdleCount(level(world));
      return Array.from({ length: n }, (_, i) => wrap(Math.PI / 2 + 0.9 + (i * TAU) / n));
    };

    const view = (): View => ({
      slime: { x: slime.x, z: slime.z, y: slime.y, size: slimeSize(level(world)), dim: world.dim, squash: slime.squash, heading: slime.heading, blink: slime.blink },
      belt, output: world.output, crateAge, hurdles: hurdleAngles(), wobble, pulse, dust,
      level: level(world), spin, coins, envelope: world.envelope, focus,
    });

    const ledger = () => {
      const lvl = level(world);
      $('[data-out]').textContent = fmt(world.output);
      $('[data-level]').textContent = String(lvl);
      $('[data-score]').textContent = fmt(world.score);
      $('[data-you]').textContent = world.dim > 0 ? `you, ${Math.round((1 - world.dim) * 100)}% as bright` : 'nothing';
      const into = stalled(world) ? 1 : (lvl + (world.xp % PER_LEVEL) / PER_LEVEL) / MAX_LEVEL;
      $<HTMLElement>('[data-meter]').style.setProperty('--fill', String(into));
      $$('[data-go]').forEach((b) => b.setAttribute('aria-pressed', String(world.zone === b.dataset.go || pending === b.dataset.go)));
      const env = $<HTMLButtonElement>('[data-envelope]');
      env.disabled = world.envelope || world.payouts < 3;
      env.textContent = world.envelope ? 'Envelope built' : world.payouts < 3 ? 'Envelope (unlocks in the trap)' : 'Build an envelope';
      $$<HTMLElement>('[data-col]').forEach((c) => c.toggleAttribute('data-here', c.dataset.col === world.zone));
      $<HTMLButtonElement>('[data-jump]').hidden = world.zone !== 'craft';
      this.dataset.zone = world.zone ?? '';
      this.dataset.stumbles = String(world.stumbles);
      this.toggleAttribute('data-stalled', stalled(world));
    };

    const showHint = () => {
      const text = world.zone === 'craft' ? `${dress.craft} · tap or Space to jump`
        : world.zone === 'trap' && !world.envelope ? `${dress.trap} · just watch, it pays you`
        : world.zone === 'factory' ? `${dress.factory} · runs without you`
        : '';
      hint.textContent = text; hint.hidden = !text;
    };

    const announce = (e: Event) => { say.textContent = caption(e, world, dress); warn.hidden = e !== 'trap-warn'; };

    const placeTags = () => {
      if (!this.scene) return;
      const w = stage.clientWidth, h = stage.clientHeight;
      for (const z of ZONES) {
        const c = C[z];
        const p = this.scene.project(c.x, c.z - RING - 1.3, 0);
        const tag = $(`[data-tag="${z}"]`);
        tag.style.left = `${p.left}px`; tag.style.top = `${p.top}px`;
        tag.style.visibility = !world.zone && !pending && p.left > 30 && p.left < w - 30 && p.top > 12 && p.top < h - 12 ? '' : 'hidden';
      }
      const k = this.scene.project(C.trap.x, C.trap.z, 3.6);
      pop.style.left = `${k.left}px`; pop.style.top = `${k.top}px`;
    };

    const draw = () => { this.scene?.render(view()); placeTags(); };

    const apply = (step: Step) => {
      world = step.world;
      announce(step.event);
      ledger(); showHint();
    };

    /** Keeps time-driven rules running when nothing animates (reduced motion, no WebGL). */
    const catchUp = () => {
      const now = performance.now();
      if (!animated()) world = tick(world, (now - last) / 1000);
      last = now;
    };
    const syncPayTimer = () => {
      clearInterval(payTimer); payTimer = 0;
      if (world.zone === 'trap' && !animated()) payTimer = window.setInterval(() => { catchUp(); payOnce(); draw(); }, PAYOUT_EVERY * 1000);
    };

    const exitPoint = (zone: Zone) => {
      const c = C[zone];
      const a = Math.atan2(C.start.z - c.z, C.start.x - c.x);
      return { x: c.x + Math.cos(a) * (RING + 1.7), z: c.z + Math.sin(a) * (RING + 1.7) };
    };

    const payOnce = () => {
      if (world.zone !== 'trap') return;
      const fenced = world.envelope;
      pop.textContent = `+${fmt(trapGain(world.streak))}`;
      pop.hidden = false; pop.classList.remove('go'); void pop.offsetWidth; pop.classList.add('go');
      coins = 1;
      apply(payout(world));
      if (fenced) {
        const out = exitPoint('trap');
        mode = animated() ? 'walk' : 'idle'; slime.tx = out.x; slime.tz = out.z;
        if (!animated()) { slime.x = out.x; slime.z = out.z; }
        syncPayTimer();
      }
    };

    const rimPoint = (zone: Zone) => {
      const c = C[zone];
      const a = Math.atan2(slime.z - c.z, slime.x - c.x);
      return { x: c.x + Math.cos(a) * RING, z: c.z + Math.sin(a) * RING, a };
    };

    const arrive = (zone: Zone) => {
      pending = null;
      const step = enter(world, zone);
      if (step.event === 'trap-blocked') { mode = 'idle'; apply(step); return; }
      const r = rimPoint(zone);
      slime.x = r.x; slime.z = r.z; slime.angle = r.a; orbitStart = r.a; mode = 'orbit';
      payClock = 0; wobble = []; slime.air = 0; slime.y = 0;
      apply(step); syncPayTimer();
    };

    const leaveZone = (insist = false) => {
      if (!world.zone) return true;
      const step = leave(world, insist);
      apply(step);
      if (step.event === 'trap-warn') { mode = 'orbit'; return false; }
      mode = 'idle'; slime.air = 0; slime.y = 0; syncPayTimer();
      return true;
    };

    const go = (zone: Zone) => {
      catchUp();
      if (world.zone === zone) return;
      if (!leaveZone()) { pending = zone; return; }
      if (!canEnter(world, zone)) { apply({ world, event: 'trap-blocked' }); return; }
      const r = rimPoint(zone);
      if (!animated()) { slime.x = r.x; slime.z = r.z; arrive(zone); draw(); return; }
      slime.tx = r.x; slime.tz = r.z; pending = zone; mode = 'walk'; ledger(); wake();
    };

    const walkTo = (x: number, z: number) => {
      catchUp();
      x = Math.max(-B.x, Math.min(B.x, x)); z = Math.max(-B.z, Math.min(B.z, z));
      const hit = ZONES.find((k) => Math.hypot(x - C[k].x, z - C[k].z) < RING + 0.9);
      if (hit) return go(hit);
      if (!leaveZone()) return;
      pending = null; slime.tx = x; slime.tz = z;
      if (!animated()) { slime.x = x; slime.z = z; draw(); return; }
      mode = 'walk'; wake();
    };

    /** Craft input. Animated: a real jump over the hurdles. Otherwise each press clears one hurdle. */
    const jump = () => {
      if (world.zone !== 'craft') return;
      if (!animated()) { apply(clear(world)); draw(); return; }
      if (slime.air > 0) { if (slime.air < LEAD) queued = clock; return; }
      slime.air = JUMP; slime.squash = -0.12;
    };

    const crossed = (from: number, to: number, a: number) => {
      const d = wrap(a - from);
      return d > 0 && d <= to - from;
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now; clock += dt;
      const before = Math.floor(world.output);
      world = tick(world, dt);
      if (Math.floor(world.output) !== before) { crateAge = 0; lastCrate = clock; } else crateAge = clock - lastCrate;
      if (world.factoryOn) belt = (belt + dt * 0.11) % 1;
      spin += dt * (world.envelope ? 0.35 : 1.7);
      if (coins > 0) coins = Math.max(0, coins - dt * 1.5);
      if (pulse) { pulse.t += dt * 2.4; if (pulse.t >= 1) pulse = null; }
      if (dust) { dust.t += dt * 3; if (dust.t >= 1) dust = null; }
      wobble = wobble.map((w) => Math.max(0, w - dt * 2));
      slime.blink = (clock % 3.4) < 0.12 ? 1 : 0;

      // Camera follows the zone you're in, and pulls back out when you leave.
      const fz = world.zone ? C[world.zone] : pending ? C[pending] : { x: 0, z: 0 };
      const zoomTo = world.zone ? ZOOM_IN : 1;
      focus.x = ease(focus.x, world.zone ? fz.x : 0, 3, dt); focus.z = ease(focus.z, world.zone ? fz.z : 0, 3, dt);
      focus.zoom = ease(focus.zoom, zoomTo, 3, dt);

      if (mode === 'walk') {
        const dx = slime.tx - slime.x, dz = slime.tz - slime.z, d = Math.hypot(dx, dz), step = WALK * dt;
        slime.heading = Math.atan2(dx, dz);
        slime.y = 0.22 * Math.abs(Math.sin(clock * 12));
        slime.squash = 0.1 * Math.cos(clock * 24);
        if (d <= step) { slime.x = slime.tx; slime.z = slime.tz; slime.y = 0; slime.squash = 0.18; dust = { x: slime.x, z: slime.z, t: 0 }; if (pending) arrive(pending); else mode = 'idle'; }
        else { slime.x += (dx / d) * step; slime.z += (dz / d) * step; }
      } else if (mode === 'orbit' && world.zone) {
        const c = C[world.zone];
        const speed = world.zone === 'craft' ? craftSpeed(level(world)) : world.zone === 'trap' ? 0.7 : 1.6;
        const from = slime.angle;
        slime.angle += dt * speed;
        if (world.zone === 'craft') {
          if (slime.air > 0) {
            slime.air -= dt;
            const t = 1 - Math.max(0, slime.air) / JUMP;
            slime.y = 1.6 * 4 * t * (1 - t);
            slime.squash = ease(slime.squash, -0.08, 10, dt);
            if (slime.air <= 0) {
              slime.y = 0; slime.squash = 0.22; dust = { x: slime.x, z: slime.z, t: 0 };
              if (clock - queued < LEAD + 0.05) { queued = 0; slime.air = JUMP; }
            }
          } else { slime.y = 0; slime.squash = ease(slime.squash, 0.04 * Math.sin(clock * 14), 12, dt); }
          const angles = hurdleAngles();
          for (let i = 0; i < angles.length; i++) {
            if (!crossed(wrap(from), wrap(from) + (slime.angle - from), angles[i])) continue;
            if (slime.air > 0) {
              const lvlBefore = level(world);
              apply(clear(world));
              pulse = { x: slime.x, z: slime.z, t: 0 };
              if (level(world) > lvlBefore) { wobble = []; slime.squash = 0.3; }
            } else {
              // Push through the gate (no bounce-back, so no bump loop); five in a row benches you.
              apply(stumble(world));
              wobble[i] = 1; slime.squash = 0.35;
              if (!world.zone) {
                const out = exitPoint('craft');
                slime.tx = out.x; slime.tz = out.z; mode = 'walk'; slime.air = 0; slime.y = 0;
                break;
              }
            }
          }
        } else {
          slime.y = world.zone === 'trap' ? 0.05 * Math.abs(Math.sin(clock * 5)) : 0.12 * Math.abs(Math.sin(clock * 9));
          slime.squash = world.zone === 'trap' ? 0.03 * Math.sin(clock * 5) : 0.06 * Math.cos(clock * 18);
          if (world.zone === 'factory' && slime.angle - orbitStart >= TAU) { orbitStart = slime.angle; announce('factory-lap'); }
          if (world.zone === 'trap') {
            payClock += dt;
            if (payClock >= PAYOUT_EVERY) { payClock -= PAYOUT_EVERY; payOnce(); }
          }
        }
        if (mode === 'orbit') {
          slime.x = c.x + Math.cos(slime.angle) * RING; slime.z = c.z + Math.sin(slime.angle) * RING;
          slime.heading = Math.atan2(-Math.sin(slime.angle), Math.cos(slime.angle));
        }
      } else { slime.squash = ease(slime.squash, 0, 10, dt); slime.y = 0; }
      if (Math.floor(world.output) !== Number($('[data-out]').textContent!.replace(/,/g, ''))) ledger();
      draw();
      wake();
    };

    const settled = () => mode === 'idle' && !world.factoryOn && coins === 0 && !pulse && !dust
      && Math.abs(focus.zoom - (world.zone ? ZOOM_IN : 1)) < 0.002 && Math.abs(slime.squash) < 0.002;
    const wake = () => {
      if (raf || !animated() || !inView || document.hidden || settled()) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const sleep = () => { cancelAnimationFrame(raf); raf = 0; };

    // ── Controls ─────────────────────────────────────────────────────
    $$('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go as Zone), { signal }));
    $('[data-out-btn]').addEventListener('click', () => walkTo(C.start.x, C.start.z), { signal });
    $('[data-jump]').addEventListener('click', jump, { signal });
    $('[data-stay]').addEventListener('click', () => { pending = null; warn.hidden = true; say.textContent = 'You stay. The streak grows. Nothing else does.'; ledger(); }, { signal });
    $('[data-insist]').addEventListener('click', () => {
      const next = pending; pending = null;
      leaveZone(true);
      if (next) go(next); else walkTo(C.start.x, C.start.z);
    }, { signal });
    $('[data-envelope]').addEventListener('click', () => {
      catchUp();
      const out = world.zone === 'trap' ? exitPoint('trap') : null;
      apply(buildEnvelope(world)); syncPayTimer();
      if (out) { slime.tx = out.x; slime.tz = out.z; mode = animated() ? 'walk' : 'idle'; if (!animated()) { slime.x = out.x; slime.z = out.z; } }
      draw(); wake();
    }, { signal });
    $('[data-reset]').addEventListener('click', () => {
      world = initial(); mode = 'idle'; pending = null; wobble = []; syncPayTimer();
      Object.assign(slime, { x: C.start.x, z: C.start.z, tx: C.start.x, tz: C.start.z, y: 0, air: 0, squash: 0 });
      warn.hidden = true; pop.hidden = true; coins = 0; say.textContent = 'Fresh start. Pick a track.'; ledger(); showHint(); draw(); wake();
    }, { signal });
    $$('[data-dress]').forEach((b) => b.addEventListener('click', () => {
      dress = domains.find((d) => d.id === b.dataset.dress)!.dress;
      $$('[data-dress]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      for (const z of ZONES) $$<HTMLElement>(`[data-name="${z}"]`).forEach((el) => (el.textContent = dress[z]));
      $('[data-unit]').textContent = dress.unit; $('[data-gain]').textContent = dress.gain; $('[data-points]').textContent = dress.points;
      $('[data-env-text]').textContent = dress.envelope;
      showHint();
    }, { signal }));

    stage.addEventListener('pointerdown', (e) => {
      if (!this.scene || (e.target as HTMLElement).closest('button')) return;
      if (world.zone === 'craft') { e.preventDefault(); jump(); return; }
      const p = this.scene.pick(e.clientX, e.clientY);
      if (p) walkTo(p.x, p.z);
    }, { signal });
    stage.addEventListener('keydown', (e) => {
      if (world.zone === 'craft' && (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w')) { e.preventDefault(); jump(); return; }
      const dir: Record<string, [number, number]> = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
      const v = dir[e.key]; if (!v) return;
      e.preventDefault();
      walkTo(slime.x + v[0] * 2.4, slime.z + v[1] * 2.4);
    }, { signal });

    reduced.addEventListener('change', () => { this.toggleAttribute('data-reduced', reduced.matches); syncPayTimer(); showHint(); if (reduced.matches) sleep(); else wake(); }, { signal });
    this.toggleAttribute('data-reduced', reduced.matches);
    document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : wake()), { signal });
    ledger(); showHint();
    signal.addEventListener('abort', () => { sleep(); clearInterval(payTimer); });

    if (!webgl()) { this.dataset.ui = 'flat'; return; }
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (!inView) { sleep(); return; }
      if (!this.scene) void import('./scene').then(({ createWorld }) => {
        if (signal.aborted) return;
        this.scene = createWorld(stage, layout);
        this.dataset.ui = '3d';
        syncPayTimer(); showHint(); draw(); wake();
      }).catch(() => { this.dataset.ui = 'flat'; });
      else wake();
    }, { rootMargin: '200px' });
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

customElements.get('loop-world') || customElements.define('loop-world', LoopWorld);

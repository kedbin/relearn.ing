import { rules, lenses } from './rules-data';
import { describe, expect, it } from 'vitest';
import { classify, decisive, domains } from './data';
import { initial, enter, clear, stumble, payout, leave, tick, buildEnvelope, canEnter, level, hurdleCount, slimeSize, trapGain, FACTORY_RATE, MAX_LEVEL, PER_LEVEL, MAX_MISSES } from './sim';
import { caption } from './world-captions';

describe('entry 076 loop sorter', () => {
  it('sorts by the three questions', () => {
    expect(classify([null, false, null])).toBe('trap');
    expect(classify([false, true, null])).toBe('factory');
    expect(classify([true, true, true])).toBe('craft');
    expect(classify([true, true, false])).toBe('stalled');
    expect(classify([true, true, null])).toBeNull();
  });
  it('reports only the questions that decided the result', () => {
    expect(decisive([true, false, true])).toEqual([1]);
    expect(decisive([false, true, true])).toEqual([0, 1]);
    expect(decisive([true, true, false])).toEqual([0, 1, 2]);
  });
  it('gives every domain one factory, one craft and one trap example', () => {
    for (const d of domains) expect(d.presets.map((p) => classify(p.answers))).toEqual(['factory', 'craft', 'trap']);
  });
});

describe('entry 076 nine rules', () => {
  it('translates all nine rules into every lens', () => {
    expect(rules).toHaveLength(9);
    for (const r of rules) for (const l of lenses) expect(r.say[l.id].length).toBeGreaterThan(10);
  });
});

describe('entry 076 slime world', () => {
  it('factory output keeps piling up after you leave', () => {
    let w = enter(initial(), 'factory').world;
    expect(w.factoryOn).toBe(true);
    w = leave(w).world;
    expect(w.zone).toBeNull();
    expect(tick(w, 10).output).toBeCloseTo(10 * FACTORY_RATE);
  });
  it('craft levels you up every few clean jumps, until the track stops getting harder', () => {
    let w = enter(initial(), 'craft').world;
    expect(stumble(w).world.xp).toBe(0);
    let m = w;
    for (let i = 0; i < MAX_MISSES - 1; i++) m = stumble(m).world;
    expect(m.zone).toBe('craft');
    expect(stumble(clear(m).world).world.zone).toBe('craft'); // a clean jump resets the run
    const benched = stumble(m);
    expect(benched.event).toBe('craft-benched');
    expect(benched.world.zone).toBeNull();
    const first = [clear(w), clear(clear(w).world)].map((s) => s.event);
    expect(first).toEqual(['craft-clear', 'craft-level']);
    for (let i = 0; i < MAX_LEVEL * PER_LEVEL; i++) w = clear(w).world;
    expect(level(w)).toBe(MAX_LEVEL);
    expect(slimeSize(level(w))).toBeCloseTo(1.5);
    expect(hurdleCount(level(w))).toBeLessThanOrEqual(6);
    const extra = clear(w);
    expect(extra.event).toBe('craft-stalled');
    expect(level(extra.world)).toBe(MAX_LEVEL);
  });
  it('trap pays on its own, doubles, fades the slime, and resists leaving', () => {
    let w = enter(initial(), 'trap').world;
    for (let i = 0; i < 3; i++) w = payout(w).world;
    expect(w.score).toBe(trapGain(0) + trapGain(1) + trapGain(2));
    expect(w.dim).toBeGreaterThan(0.1);
    expect(level(w)).toBe(0);
    expect(leave(w).event).toBe('trap-warn');
    expect(leave(w, true).world.zone).toBeNull();
  });
  it('an envelope opens the trap only after a clean jump, for one payout', () => {
    let w = buildEnvelope(initial()).world;
    expect(canEnter(w, 'trap')).toBe(false);
    expect(enter(w, 'trap').event).toBe('trap-blocked');
    w = leave(clear(enter(w, 'craft').world).world).world;
    w = enter(w, 'trap').world;
    const fenced = payout(w);
    expect(fenced.event).toBe('trap-pay-fenced');
    expect(fenced.world.zone).toBeNull();
    expect(fenced.world.dim).toBe(w.dim);
    expect(canEnter(fenced.world, 'trap')).toBe(false);
  });
  it('has a caption for every event in every dress', () => {
    const events = ['start-belt','enter-factory','factory-lap','leave-factory','enter-craft','craft-clear','craft-level','craft-stalled','craft-stumble','craft-benched','leave-craft','enter-trap','trap-pay','trap-pay-fenced','trap-blocked','trap-warn','leave-trap','envelope'] as const;
    for (const d of domains) for (const e of events) expect(caption(e, { ...initial(), streak: 1 }, d.dress)).toMatch(/\w/);
  });
});

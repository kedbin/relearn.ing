import { describe, expect, it } from 'vitest';
import {
  start, saw, hone, total, finished, isSharp, wasted, neverStopping, sharpenFirst, strokesPerPiece, decide, spell, clock,
  presets, FIX_STEPS, SAVED_STEPS, LEFT_STEPS, type Bench,
} from './model';

const run = (b: Bench) => { let n = 0; while (!finished(b)) { b = saw(b).bench; if (++n > 999) throw Error('never finishes'); } return b; };
const sharpen = (b: Bench, passes = 6) => { for (let i = 0; i < passes; i++) b = hone(b).bench; return b; };

describe('the bench', () => {
  it('matches its own shortcuts for both plans', () => {
    for (const job of [1, 3, 15]) {
      expect(total(run(start(job)))).toBe(neverStopping(job));
      expect(total(run(sharpen(start(job))))).toBe(sharpenFirst(job));
    }
  });
  it('costs three minutes and saves one minute a piece', () => {
    expect(sharpenFirst(0)).toBe(180);
    expect((strokesPerPiece(0) - strokesPerPiece(6)) * 10).toBe(60);
    expect(neverStopping(1)).toBeLessThan(sharpenFirst(1));
    expect(neverStopping(3)).toBe(sharpenFirst(3));
    expect(neverStopping(4)).toBeGreaterThan(sharpenFirst(4));
  });
  it('still rewards stopping halfway through the tray', () => {
    let b = start(15);
    while (b.cut < 5) b = saw(b).bench;
    const late = total(run(sharpen(b)));
    expect(late).toBeGreaterThan(sharpenFirst(15));
    expect(late).toBeLessThan(neverStopping(15));
  });
  it('charges for honing past sharp and gives nothing back', () => {
    const sharp = sharpen(start(3));
    expect(isSharp(sharp)).toBe(true);
    const step = hone(sharp);
    expect(step.event).toBe('wasted');
    expect(step.bench.edge).toBe(sharp.edge);
    expect(wasted(step.bench)).toBe(30);
    expect(total(step.bench)).toBe(total(sharp) + 30);
  });
  it('keeps one timeline segment per piece', () => {
    expect(run(start(3)).timeline).toEqual(Array(3).fill({ kind: 'cut', seconds: 70 }));
  });
  it('finishes a piece straight away when honing lowers the strokes it still needs', () => {
    let b = start(2);
    for (let i = 0; i < 5; i++) b = saw(b).bench;
    b = sharpen(b);
    expect(saw(b).event).toBe('piece');
  });
  it('ignores input once the job is finished', () => {
    const b = run(start(1));
    expect(saw(b)).toEqual({ bench: b, event: 'none' });
    expect(hone(b)).toEqual({ bench: b, event: 'none' });
  });
});

describe('the rule', () => {
  it('separates sharpening from yak-shaving', () => {
    const call = (id: string) => { const p = presets.find((x) => x.id === id)!; return decide(p.fix, p.saved, p.left).call; };
    expect([call('thighs'), call('light'), call('inbox')]).toEqual(['sharpen', 'sharpen', 'sharpen']);
    expect([call('notes'), call('once')]).toEqual(['just cut', 'just cut']);
  });
  it('calls near break-even a toss-up', () => expect(decide(180, 60, 3).call).toBe('toss-up'));
  it('counts the repetition that repays the fix', () => {
    expect(decide(180, 60, 15).paysOn).toBe(3);
    expect(decide(100, 60, 15).paysOn).toBe(2);
  });
  it('puts every preset on a slider detent', () => {
    for (const p of presets) {
      expect(FIX_STEPS).toContain(p.fix); expect(SAVED_STEPS).toContain(p.saved); expect(LEFT_STEPS).toContain(p.left);
    }
  });
  it('writes durations plainly', () => {
    expect([spell(1), spell(45), spell(60), spell(720), spell(5400)]).toEqual(['1 second', '45 seconds', '1 minute', '12 minutes', '1.5 hours']);
    expect(clock(190)).toBe('3:10');
  });
});

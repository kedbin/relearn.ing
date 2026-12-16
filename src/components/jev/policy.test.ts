import { describe, expect, it } from 'vitest';
import { decide, raceProgress } from './policy';

describe('routing illustration', () => {
  it('starts both packets together and uses one clock at 25:1', () => {
    expect(raceProgress(0)).toEqual([0, 0]);
    expect(raceProgress(40)).toEqual([.02, .5]);
    expect(raceProgress(80)).toEqual([.04, 1]);
    expect(raceProgress(1000)).toEqual([.5, 1]);
    expect(raceProgress(2000)).toEqual([1, 1]);
    expect(raceProgress(0, true)).toEqual([1, 1]);
  });
  it('distinguishes a question from an instruction only after the veto', () => {
    expect([0, 1].map(i => decide(i, false).port)).toEqual([1, 1]);
    expect([0, 1].map(i => decide(i, true).port)).toEqual([0, 1]);
  });
  it('requires positive evidence including the boundary', () => {
    expect([null, 69, 70].map(score => decide(1, true, score).port)).toEqual([0, 0, 1]);
  });
  it('does not reroute project creation or cleanup to a worker', () => {
    for (const veto of [false, true]) {
      expect(decide(2, veto, 100).port).toBe(2);
      expect(decide(3, veto, 100).port).toBe(3);
    }
  });
});

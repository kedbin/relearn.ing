import { describe, expect, it } from 'vitest';
import { rungs, read, money, YEAR, of100, dotAt, score, decide, TOP, WORK, BAR, starts, seenAs, yeses, type Desk } from './model';

describe('the two staircases', () => {
  it('climbs on both sides and crosses between the middle and the upper quarter', () => {
    for (let i = 1; i <= TOP; i++) { expect(rungs[i].job).toBeGreaterThan(rungs[i - 1].job); expect(rungs[i].own).toBeGreaterThan(rungs[i - 1].own); }
    expect(rungs.map((_, i) => read(i).ahead)).toEqual(['job', 'job', 'job', 'own', 'own']);
  });
  it('says what the numbers say', () => {
    expect([money(rungs[2].job), money(rungs[2].own)]).toEqual(['$41,000', '$29,000']);
    expect(rungs[0].job / rungs[0].own).toBeGreaterThan(2);
    expect(rungs[1].job / rungs[1].own).toBeCloseTo(1.95, 1);
    expect(rungs[4].own / rungs[4].job).toBeCloseTo(1.93, 1);
  });
});

describe('a year later', () => {
  it('rounds the study to one hundred people', () => {
    expect(YEAR.own + YEAR.both + YEAR.job).toBe(YEAR.people);
    for (const k of ['own', 'both', 'job'] as const) expect(Math.round((YEAR[k] / YEAR.people) * 100)).toBe(of100[k]);
    const dots = Array.from({ length: 100 }, (_, i) => dotAt(i));
    expect((['own', 'both', 'job'] as const).map((k) => dots.filter((d) => d === k).length)).toEqual([8, 27, 65]);
  });
  it('scores a guess', () => {
    expect(score(8)).toContain('Close'); expect(score(50)).toBe('You said 50. It was 8.'); expect(score(0)).toContain('better');
  });
});

describe('three quotes', () => {
  const all: Desk[] = [];
  for (const boss of ['none', 'soon', 'dated'] as const) for (const market of ['unknown', 'similar', 'better'] as const)
    for (const customer of ['none', 'once', 'repeat', 'half'] as const) for (const cushion of ['none', 'some', 'six'] as const) all.push({ boss, market, customer, cushion });

  it('only suggests leaping with both the income and the cushion', () => {
    for (const d of all) expect(decide(d).call === 'leap').toBe(d.customer === 'half' && d.cushion === 'six');
  });
  it('never stays for a vague promise or moves without an offer', () => {
    for (const d of all) {
      const { call } = decide(d);
      if (call === 'stay' || call === 'compare') expect(d.boss).toBe('dated');
      if (call === 'move' || call === 'compare') expect(d.market).toBe('better');
    }
  });
  it('always puts saving first when there is no cash', () => {
    for (const d of all) if (d.cushion === 'none') expect(decide(d).also[0]).toContain('payday transfer');
  });
  it('gives the side business first place when both ladders are stuck and strangers return', () => {
    expect(decide({ boss: 'soon', market: 'similar', customer: 'repeat', cushion: 'some' }).call).toBe('grow');
    expect(decide({ boss: 'none', market: 'unknown', customer: 'none', cushion: 'none' }).call).toBe('ask');
  });
});

describe('same work, different start', () => {
  const by = (id: string) => starts.find((s) => s.id === id)!;
  it('clears the bar on merit in every case', () => expect(WORK).toBeGreaterThan(BAR));
  it('rescues one bad judge by asking three, and not a tilt everyone shares', () => {
    expect(seenAs(by('boss'), false).map((v) => v >= BAR)).toEqual([false, true, true]);
    expect([yeses(by('everyone'), false), yeses(by('everyone'), true)]).toEqual([0, 0]);
  });
  it('helps the unseen when the work is shown, and never lowers anyone', () => {
    expect([yeses(by('unseen'), false), yeses(by('unseen'), true)]).toEqual([0, 3]);
    for (const s of starts) seenAs(s, true).forEach((v, i) => expect(v).toBeGreaterThanOrEqual(seenAs(s, false)[i]));
  });
});

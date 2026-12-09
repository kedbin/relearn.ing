import { describe, expect, it } from 'vitest';
import { DEFAULTS, compare, parseWhistle, seconds, tokens, wordAt, wordErrors } from './model';

describe('entry 072 typing vs talking model', () => {
  it('reproduces the Ruan et al. ratio when nothing but entry counts', () => {
    const c = compare({ ...DEFAULTS, wer: 0, finishSeconds: 0 });
    expect(c.speedup).toBeCloseTo(153 / 52, 5);
    expect(c.breakEvenFixSeconds).toBeNull();
  });

  it('shrinks the advantage when planning dominates, as Gould found for dictation', () => {
    const entry = compare({ ...DEFAULTS, thinkShare: 0 });
    const composing = compare({ ...DEFAULTS, thinkShare: 2 / 3 });
    expect(composing.speedup).toBeLessThan(entry.speedup);
    expect(composing.speedup).toBeGreaterThan(1);
    expect(composing.speedup).toBeLessThan(1.6);
    expect(composing.type.think).toBeCloseTo(composing.talk.think, 9);
  });

  it('lets expensive fixes make talking slower and reports the break-even cost', () => {
    const c = compare({ ...DEFAULTS, wer: 0.1, fixSeconds: 30 });
    expect(c.speedup).toBeLessThan(1);
    const be = c.breakEvenFixSeconds!;
    const atBreakEven = compare({ ...DEFAULTS, wer: 0.1, fixSeconds: be });
    expect(atBreakEven.speedup).toBeCloseTo(1, 6);
  });

  it('clamps nonsense inputs instead of dividing by zero', () => {
    const c = compare({ ...DEFAULTS, words: 0, typeWpm: 0, speakWpm: 0, thinkShare: 5 });
    expect(Number.isFinite(c.speedup)).toBe(true);
  });
});

describe('word errors', () => {
  const script = 'The first time you watch a jiu-jitsu match, you might wonder.';
  it('counts nothing for a perfect transcript, ignoring case and punctuation', () => {
    expect(wordErrors(script, 'the first time you watch a Jiu-Jitsu match you might wonder').errors).toBe(0);
  });
  it('counts a substitution and a deletion', () => {
    // Whistle without vocabulary: "the Jitsu" for "a jiu-jitsu" -> two substitutions.
    expect(wordErrors(script, 'The first time you watch the Jitsu match, you might wonder.').errors).toBe(2);
    // With the keyword: "watch Jiu-jitsu match" -> one deletion.
    const s = wordErrors(script, 'The first time you watch Jiu-jitsu match, you might wonder.');
    expect(s.errors).toBe(1);
    expect(s.rate).toBeCloseTo(1 / tokens(script).length, 9);
  });
});

describe('Whistle output', () => {
  const json = '{"text":" Before you try ","language":"en","words":[{"word":"Before","start":0.08,"end":0.4,"probability":0.9},{"word":"you","start":0.4,"end":0.56,"probability":0.99},{"bad":1}]}';
  it('parses text and drops malformed words', () => {
    const r = parseWhistle(json);
    expect(r.text).toBe('Before you try');
    expect(r.words).toHaveLength(2);
  });
  it('finds the word under the playhead', () => {
    const { words } = parseWhistle(json);
    expect(wordAt(words!, 0.1)).toBe(0);
    expect(wordAt(words!, 0.45)).toBe(1);
    expect(wordAt(words!, 2)).toBe(-1);
  });
  it('rejects output without text', () => {
    expect(() => parseWhistle('{"words":[]}')).toThrow();
  });
  it('formats seconds', () => {
    expect(seconds(0.24)).toBe('0.2 s');
    expect(seconds(42.4)).toBe('42 s');
    expect(seconds(125)).toBe('2 min 05 s');
  });
});

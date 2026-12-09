/**
 * Pure helpers for FIG. 01 in entry 072: the typing-vs-talking time model and the word error
 * count used to score Whistle's transcript of the narration clip. No DOM here, so it is testable.
 */

/** What the 12 s narration clip says: the opening of entry 071, as published. */
export const CLIP_SCRIPT =
  'Before you try to win, learn what counts. The first time you watch a jiu-jitsu match, you might wonder why neither person wants to stand up straight. They crouch, knees bent, making themselves harder to move.';

/** Explorer inputs. Speeds are words per minute; rates are fractions; times are seconds. */
export interface PromptParams {
  words: number;
  typeWpm: number;
  speakWpm: number;
  /** Recognizer word error rate, 0..1. */
  wer: number;
  /** Seconds to notice and fix one wrong word. An assumption the reader sets. */
  fixSeconds: number;
  /** Share of the typed composition spent planning, 0..0.9 (Gould: about two-thirds). */
  thinkShare: number;
  /** Seconds from letting go of the key to having text. */
  finishSeconds: number;
}

export interface Breakdown { think: number; enter: number; fix: number; total: number }

export interface Comparison {
  type: Breakdown;
  talk: Breakdown;
  /** type.total / talk.total: above 1 means talking is faster. */
  speedup: number;
  /** Fix cost per wrong word at which talking stops winning; null when it can never lose on fixes. */
  breakEvenFixSeconds: number | null;
}

export const DEFAULTS: PromptParams = {
  words: 120,
  typeWpm: 52, // Ruan et al.: iPhone keyboard, English
  speakWpm: 153, // Ruan et al.: speech input, English
  wer: 0.04,
  fixSeconds: 4,
  thinkShare: 0,
  finishSeconds: 0.2,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function compare(p: PromptParams): Comparison {
  const words = Math.max(1, p.words);
  const share = clamp(p.thinkShare, 0, 0.9);
  const typeEnter = (words / Math.max(1, p.typeWpm)) * 60;
  const talkEnter = (words / Math.max(1, p.speakWpm)) * 60;
  // Planning is the same for both: it is whatever share of the typed composition the reader sets.
  const think = (share / (1 - share)) * typeEnter;
  const errors = words * clamp(p.wer, 0, 1);
  const talkFix = errors * Math.max(0, p.fixSeconds) + Math.max(0, p.finishSeconds);

  const type = { think, enter: typeEnter, fix: 0, total: think + typeEnter };
  const talk = { think, enter: talkEnter, fix: talkFix, total: think + talkEnter + talkFix };
  const headroom = typeEnter - talkEnter - Math.max(0, p.finishSeconds);
  return {
    type,
    talk,
    speedup: type.total / talk.total,
    breakEvenFixSeconds: errors > 0 ? Math.max(0, headroom / errors) : null,
  };
}

/** Words as a reader would count them: runs of letters, digits, apostrophes and hyphens. */
export function tokens(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).map((w) => w.replace(/’/g, "'"));
}

export interface WordScore { errors: number; reference: number; rate: number }

/** Word-level Levenshtein distance against a reference: substitutions + insertions + deletions. */
export function wordErrors(reference: string, hypothesis: string): WordScore {
  const r = tokens(reference);
  const h = tokens(hypothesis);
  let prev = Array.from({ length: h.length + 1 }, (_, j) => j);
  for (let i = 1; i <= r.length; i++) {
    const row = [i];
    for (let j = 1; j <= h.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (r[i - 1] === h[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  const errors = prev[h.length];
  return { errors, reference: r.length, rate: r.length ? errors / r.length : 0 };
}

/** Seconds as "0.4 s", "12 s" or "1 min 05 s". */
export function seconds(s: number): string {
  if (s < 10) return `${s.toFixed(1)} s`;
  if (s < 60) return `${Math.round(s)} s`;
  const m = Math.floor(s / 60);
  return `${m} min ${String(Math.round(s - m * 60)).padStart(2, '0')} s`;
}

/** Whistle's JSON result, as the Cactus runtime returns it with word timestamps on. */
export interface WhistleWord { word: string; start: number; end: number; probability: number }
export interface WhistleResult { text: string; language?: string; words?: WhistleWord[] }

export function parseWhistle(json: string): WhistleResult {
  const data = JSON.parse(json) as Partial<WhistleResult>;
  if (typeof data.text !== 'string') throw new Error('Whistle returned no text');
  const words = Array.isArray(data.words)
    ? data.words.filter((w): w is WhistleWord => typeof w?.word === 'string' && Number.isFinite(w.start) && Number.isFinite(w.end))
    : undefined;
  return { text: data.text.trim(), language: data.language, words };
}

/** Index of the word playing at time t, or -1 between words. */
export function wordAt(words: readonly WhistleWord[], t: number): number {
  for (let i = 0; i < words.length; i++) if (t >= words[i].start && t < words[i].end) return i;
  return -1;
}

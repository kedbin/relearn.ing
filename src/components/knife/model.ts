/**
 * Entry 078's arithmetic. Every number is illustrative, and the figure says so.
 * A stroke costs ten seconds. A dull blade needs seven strokes a piece, a sharp one needs one,
 * and each honing pass (thirty seconds) removes one stroke until six passes have been made.
 * So sharpening costs three minutes and saves one minute on every piece after it.
 */
export const STROKE = 10;
export const PASS = 30;
export const FULL_EDGE = 6;

export type Segment = { kind: 'cut' | 'hone' | 'waste'; seconds: number };
export interface Bench { job: number; cut: number; strokes: number; edge: number; timeline: Segment[] }
export type Step = { bench: Bench; event: 'sawing' | 'piece' | 'finished' | 'honed' | 'sharp' | 'wasted' | 'none' };

export const start = (job: number): Bench => ({ job, cut: 0, strokes: 0, edge: 0, timeline: [] });
export const strokesPerPiece = (edge: number) => 1 + FULL_EDGE - Math.min(FULL_EDGE, edge);
export const finished = (b: Bench) => b.cut >= b.job;
export const isSharp = (b: Bench) => b.edge >= FULL_EDGE;
export const total = (b: Bench) => b.timeline.reduce((sum, s) => sum + s.seconds, 0);

/** One full stroke on the current piece. Strokes on the same piece share a timeline segment. */
export function saw(b: Bench): Step {
  if (finished(b)) return { bench: b, event: 'none' };
  const timeline = b.timeline.slice();
  const last = timeline.at(-1);
  if (b.strokes > 0 && last?.kind === 'cut') timeline[timeline.length - 1] = { kind: 'cut', seconds: last.seconds + STROKE };
  else timeline.push({ kind: 'cut', seconds: STROKE });
  const strokes = b.strokes + 1;
  if (strokes < strokesPerPiece(b.edge)) return { bench: { ...b, strokes, timeline }, event: 'sawing' };
  const bench = { ...b, strokes: 0, cut: b.cut + 1, timeline };
  return { bench, event: finished(bench) ? 'finished' : 'piece' };
}

/** One pass on the stone. Past sharp it still costs time and changes nothing: that is the yak. */
export function hone(b: Bench): Step {
  if (finished(b)) return { bench: b, event: 'none' };
  const kind = isSharp(b) ? 'waste' : 'hone';
  const timeline = b.timeline.slice();
  const last = timeline.at(-1);
  if (last?.kind === kind) timeline[timeline.length - 1] = { kind, seconds: last.seconds + PASS };
  else timeline.push({ kind, seconds: PASS });
  if (kind === 'waste') return { bench: { ...b, timeline }, event: 'wasted' };
  const bench = { ...b, edge: b.edge + 1, timeline };
  return { bench, event: isSharp(bench) ? 'sharp' : 'honed' };
}

/** Seconds for the whole job with the dull blade, and with sharpening done first. */
export const neverStopping = (job: number) => job * strokesPerPiece(0) * STROKE;
export const sharpenFirst = (job: number) => FULL_EDGE * PASS + job * STROKE;
export const wasted = (b: Bench) => b.timeline.filter((s) => s.kind === 'waste').reduce((sum, s) => sum + s.seconds, 0);

export function clock(seconds: number) {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ── The rule, for the reader's own knife ───────────────────────────────
export type Call = 'sharpen' | 'toss-up' | 'just cut';
export interface Sum { call: Call; paysOn: number; net: number }

/**
 * paysOn: the repetition on which the fix has fully paid for itself.
 * Guesses are rough, so anything within a quarter of break-even is a toss-up.
 */
export function decide(fixSeconds: number, savedSeconds: number, left: number): Sum {
  const gain = savedSeconds * left;
  const call: Call = gain > fixSeconds * 1.25 ? 'sharpen' : gain < fixSeconds * 0.75 ? 'just cut' : 'toss-up';
  return { call, paysOn: Math.ceil(fixSeconds / savedSeconds), net: gain - fixSeconds };
}

export function spell(seconds: number) {
  const s = Math.abs(Math.round(seconds));
  if (s < 60) return `${s} ${s === 1 ? 'second' : 'seconds'}`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} ${m === 1 ? 'minute' : 'minutes'}`;
  const h = Math.round(s / 360) / 10;
  return `${h} ${h === 1 ? 'hour' : 'hours'}`;
}

/** Detents for the sliders: fine where the decisions are close, coarse where they aren't. */
export const FIX_STEPS = [30, 60, 120, 180, 300, 600, 900, 1800, 3600, 7200, 14400, 28800];
export const SAVED_STEPS = [2, 5, 10, 20, 30, 60, 120, 300, 600, 1800];
export const LEFT_STEPS = [1, 2, 3, 5, 10, 15, 20, 30, 50, 100, 200, 365];

export interface Preset { id: string; name: string; fix: number; saved: number; left: number; note: string }
export const presets: Preset[] = [
  { id: 'thighs', name: 'Chicken thighs', fix: 180, saved: 60, left: 15, note: 'A dull blade and a full tray.' },
  { id: 'light', name: 'A dim desk', fix: 120, saved: 10, left: 50, note: 'Fetch the lamp, and stop squinting at every stitch.' },
  { id: 'inbox', name: 'An agent’s inbox', fix: 900, saved: 120, left: 100, note: 'Give the agent read access once, so it stops fighting a browser.' },
  { id: 'notes', name: 'The perfect notes app', fix: 28800, saved: 5, left: 365, note: 'A whole day of moving notes, to save a few seconds each day.' },
  { id: 'once', name: 'A one-off form', fix: 3600, saved: 600, left: 1, note: 'An hour of automation for a form you’ll never see again.' },
];

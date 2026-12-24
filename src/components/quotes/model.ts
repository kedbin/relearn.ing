/**
 * Entry 079's numbers and its decision rule. Data are quoted from the linked sources; the rule's thresholds are chosen.
 */

/**
 * US tax records, 2000-2015, ages 25-65, total income in thousands of 2012 dollars.
 * Bhandari, Kass, May, McGrattan and Schulz, companion table, IRS sample (3) for both groups.
 */
export interface Rung { id: string; short: string; place: string; job: number; own: number }
export const rungs: Rung[] = [
  { id: 'p10', short: 'Bottom', place: 'Bottom tenth', job: 14, own: 5.9 },
  { id: 'p25', short: 'Lower', place: 'Lower quarter', job: 24.8, own: 12.7 },
  { id: 'p50', short: 'Middle', place: 'The middle', job: 41.4, own: 29 },
  { id: 'p75', short: 'Upper', place: 'Upper quarter', job: 65.3, own: 78.4 },
  { id: 'p90', short: 'Top', place: 'Top tenth', job: 100.1, own: 193.3 },
];
export const TOP = rungs.length - 1;
export const money = (thousands: number) => `$${Math.round(thousands)},000`;

export function read(at: number) {
  const r = rungs[at], gap = Math.round(r.own) - Math.round(r.job);
  const lines = [
    'One in ten makes less than this. Down here, the job pays more than twice as much.',
    'A quarter make less than this. The job still pays about twice as much.',
    'Half make more, half make less. The job is ahead by $12,000.',
    'Now only a quarter make more. This is where the business has pulled ahead.',
    'Only one in ten makes more than this. Up here, the business pays almost double.',
  ];
  return { ...r, ahead: gap > 0 ? ('own' as const) : ('job' as const), line: lines[at] };
}

/** US Current Population Survey, 1996-2025: 6,089 people seen adding self-employment to a job, one year on. */
export const YEAR = { people: 6089, own: 495, both: 1639, job: 3955 };
export const of100 = { own: 8, both: 27, job: 65 };
export type Dot = 'own' | 'both' | 'job';
export const dotAt = (i: number): Dot => (i < of100.own ? 'own' : i < of100.own + of100.both ? 'both' : 'job');

export function score(guess: number) {
  const off = guess - of100.own;
  if (Math.abs(off) <= 3) return `You said ${guess}. Close: it was 8.`;
  return off > 0 ? `You said ${guess}. It was 8.` : `You said ${guess}. It was a little better than that: 8.`;
}

// ── Three quotes ───────────────────────────────────────────────────────
export type Boss = 'none' | 'soon' | 'dated';
export type Market = 'unknown' | 'similar' | 'better';
export type Customer = 'none' | 'once' | 'repeat' | 'half';
export type Cushion = 'none' | 'some' | 'six';
export interface Desk { boss: Boss; market: Market; customer: Customer; cushion: Cushion }
export type Call = 'ask' | 'stay' | 'move' | 'compare' | 'grow' | 'learn' | 'cushion' | 'leap';
export interface Advice { call: Call; title: string; why: string; also: string[] }

export function decide(d: Desk): Advice {
  const also: string[] = [];
  const out = (call: Call, title: string, why: string): Advice => ({ call, title, why, also });
  if (d.cushion === 'none') also.push('Set up the payday transfer first. Every path is safer with some cash under it.');

  if (d.customer === 'half') {
    return d.cushion === 'six'
      ? out('leap', 'You could leap.', 'The business has covered half your take-home for six months, and you have six months of bills in cash. One last check: could you get back into a job if it went quiet?')
      : out('cushion', 'Not yet. Build the cushion.', 'The business is doing its part. What’s missing is six months of bills in cash. Send its profit there.');
  }
  if (d.customer === 'once') also.push('One sale is a good sign. See if anyone comes back before you spend more.');
  const keep = () => { if (d.customer === 'repeat') also.push('Keep the side business too, at eight hours a week or less, so it doesn’t cost you the raise.'); };

  if (d.boss === 'dated' && d.market === 'better') { keep(); return out('compare', 'Put them side by side.', 'Two real quotes. Compare the whole deal: pay, pension, hours, and how safe each job looks. Take the better one.'); }
  if (d.market === 'better') { keep(); return out('move', 'Price the move.', 'You have a written offer. Compare time, benefits and job security before treating a higher salary as a raise. Try the calculation below.'); }
  if (d.boss === 'dated') { keep(); return out('stay', 'Stay for that date.', 'You have a number and a deadline. Give it twelve months at most. If the date slides, treat it as no quote.'); }
  if (d.market === 'unknown') {
    keep();
    if (d.boss === 'soon') also.push('“Soon” isn’t a quote. Ask what the step is, what it pays and by when.');
    return out('ask', 'Find a range first.', 'An offer can take months. Look up a posted range for comparable work and check what the high end requires. That gives you a specific question to ask.');
  }
  if (d.customer === 'repeat') return out('grow', 'Keep the job, grow the side.', 'Neither ladder is moving, and strangers keep paying you. This is where the side business earns first place. Cap it at eight hours a week for now.');
  return out('learn', 'Keep the search small.', 'The offer you found is similar. Try one different role or show a sample to a different buyer before investing more time.');
}

// ── Same work, different start ─────────────────────────────────────────
/** Illustrative. The work never changes; only how each person sees it does. */
export const WORK = 70, BAR = 60;
export const judges = ['Your boss', 'Another employer', 'A stranger'] as const;
export type StartId = 'ahead' | 'unseen' | 'boss' | 'everyone';
export interface Start { id: StartId; name: string; tilt: [number, number, number] }
export const starts: Start[] = [
  { id: 'ahead', name: 'The boss is a fan', tilt: [20, -5, -5] },
  { id: 'unseen', name: 'Nobody has seen my work', tilt: [-18, -18, -18] },
  { id: 'boss', name: 'My boss has me wrong', tilt: [-30, -5, -5] },
  { id: 'everyone', name: 'They all mark me down', tilt: [-30, -26, -26] },
];
/** Showing the work, or having someone vouch for it, halves the misreading. It never removes it. */
export const seenAs = (start: Start, shown: boolean) => start.tilt.map((t) => WORK + (shown && t < 0 ? t / 2 : t));
export const yeses = (start: Start, shown: boolean) => seenAs(start, shown).filter((v) => v >= BAR).length;
export function startLine(id: StartId, shown: boolean): string {
  if (id === 'ahead') return 'The first door was open before you knocked. The work is the same as in the other three.';
  if (id === 'unseen') return shown ? 'Same work, now visible. In this example, that’s enough to move every door.' : 'This work clears the line. Nobody knows it exists.';
  if (id === 'boss') return shown ? 'Your boss still doesn’t see it. The other two do.' : 'Ask only your boss and the answer is no. Here, asking three people gets two yeses.';
  return shown ? 'Closer, and still no. Three quotes don’t fix a tilt that everyone shares. That isn’t a lack of effort.' : 'Three asks, three noes, for work that clears the line. When that happens, it isn’t about you.';
}

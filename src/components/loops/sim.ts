/**
 * Entry 076's slime world: the rules, with no rendering. One slime, three looping tracks.
 * - Factory: once started, output piles up whether or not you are there. Your own laps add nothing.
 * - Craft: you jump the hurdles yourself. Clears level you up, add hurdles and grow the slime,
 *   until the track stops getting harder (stalled).
 * - Trap: it pays out on its own, doubling each time, and fades the slime a little. Nothing else accumulates.
 *   An envelope fences it: the gate opens only after a clear that built something, for one payout.
 */
export type Zone = 'factory' | 'craft' | 'trap';
export const ZONES: Zone[] = ['factory', 'craft', 'trap'];

export interface World {
  zone: Zone | null;
  factoryOn: boolean;
  output: number;
  xp: number;
  stumbles: number;
  missRun: number;      // misses in a row on the craft track
  score: number;
  streak: number;
  dim: number;
  payouts: number;
  envelope: boolean;
  earned: boolean;
}

/** Board geometry shared by the scene and the controller (world units). Phones get a compact triangle. */
export const RING = 3;
export interface Layout { centers: Record<Zone | 'start', { x: number; z: number }>; bounds: { x: number; z: number } }
export const WIDE: Layout = {
  centers: { factory: { x: -8.4, z: 0.9 }, craft: { x: 0, z: -3.9 }, trap: { x: 8.4, z: 0.9 }, start: { x: 0, z: 5.2 } },
  bounds: { x: 13, z: 7.6 },
};
export const NARROW: Layout = {
  centers: { factory: { x: -4.7, z: 2.9 }, craft: { x: 0, z: -4.2 }, trap: { x: 4.7, z: 2.9 }, start: { x: 0, z: 8.4 } },
  bounds: { x: 9.6, z: 9.6 },
};

export const FACTORY_RATE = 1.6; // output per second once the belt runs
export const MAX_LEVEL = 5;
export const PER_LEVEL = 2; // clean jumps per level
export const MAX_DIM = 0.6;
export const PAYOUT_EVERY = 0.9; // seconds between automatic trap payouts
export const MAX_MISSES = 5;    // misses in a row before the slime is taken off the craft track

export const initial = (): World => ({
  zone: null, factoryOn: false, output: 0, xp: 0, stumbles: 0, missRun: 0, score: 0, streak: 0, dim: 0, payouts: 0, envelope: false, earned: false,
});

export const level = (w: Pick<World, 'xp'>) => Math.min(MAX_LEVEL, Math.floor(w.xp / PER_LEVEL));
export const stalled = (w: Pick<World, 'xp'>) => w.xp >= MAX_LEVEL * PER_LEVEL;
export const slimeSize = (lvl: number) => 1 + 0.1 * Math.min(MAX_LEVEL, lvl);
/** Hurdles on the craft track, and how fast the slime runs it (radians per second). */
export const hurdleCount = (lvl: number) => Math.min(6, 2 + lvl);
export const craftSpeed = (lvl: number) => 2.0 + 0.15 * Math.min(MAX_LEVEL, lvl);
export const trapGain = (streak: number) => 10 * 2 ** Math.min(streak, 20);

export type Event =
  | 'start-belt' | 'enter-factory' | 'factory-lap' | 'leave-factory'
  | 'enter-craft' | 'craft-clear' | 'craft-level' | 'craft-stalled' | 'craft-stumble' | 'craft-benched' | 'leave-craft'
  | 'enter-trap' | 'trap-pay' | 'trap-pay-fenced' | 'trap-blocked' | 'trap-warn' | 'leave-trap' | 'envelope';

export interface Step { world: World; event: Event }

export function tick(w: World, seconds: number): World {
  return w.factoryOn && seconds > 0 ? { ...w, output: w.output + FACTORY_RATE * seconds } : w;
}

export const canEnter = (w: World, zone: Zone) => !(zone === 'trap' && w.envelope && !w.earned);

export function enter(w: World, zone: Zone): Step {
  if (!canEnter(w, zone)) return { world: w, event: 'trap-blocked' };
  const world = { ...w, zone, streak: zone === 'trap' ? 0 : w.streak, missRun: 0 };
  if (zone === 'factory') return w.factoryOn ? { world, event: 'enter-factory' } : { world: { ...world, factoryOn: true }, event: 'start-belt' };
  return { world, event: zone === 'craft' ? 'enter-craft' : 'enter-trap' };
}

/** A hurdle cleared on the craft track. */
export function clear(w: World): Step {
  if (stalled(w)) return { world: { ...w, xp: w.xp + 1, earned: true, missRun: 0 }, event: 'craft-stalled' };
  const xp = w.xp + 1;
  const world = { ...w, xp, earned: true, missRun: 0, dim: Math.max(0, w.dim - 0.1) };
  return { world, event: level({ xp }) > level(w) ? 'craft-level' : 'craft-clear' };
}

/** A gate hit on the craft track. The slime pushes through; after MAX_MISSES in a row it is taken off the track. */
export function stumble(w: World): Step {
  const missRun = w.missRun + 1;
  if (missRun >= MAX_MISSES) return { world: { ...w, stumbles: w.stumbles + 1, missRun: 0, zone: null }, event: 'craft-benched' };
  return { world: { ...w, stumbles: w.stumbles + 1, missRun }, event: 'craft-stumble' };
}

/** The trap pays on its own. With an envelope, one payout and you are out. */
export function payout(w: World): Step {
  const base = { ...w, score: w.score + trapGain(w.streak), streak: w.streak + 1, payouts: w.payouts + 1 };
  if (w.envelope) return { world: { ...base, earned: false, zone: null, streak: 0 }, event: 'trap-pay-fenced' };
  return { world: { ...base, dim: Math.min(MAX_DIM, w.dim + 0.05) }, event: 'trap-pay' };
}

/** Leaving a trap mid-streak asks twice, unless you insist. */
export function leave(w: World, insist = false): Step {
  if (w.zone === 'trap' && !w.envelope && w.streak >= 3 && !insist) return { world: w, event: 'trap-warn' };
  const event: Event = w.zone === 'factory' ? 'leave-factory' : w.zone === 'craft' ? 'leave-craft' : 'leave-trap';
  return { world: { ...w, zone: null, streak: 0 }, event };
}

export const buildEnvelope = (w: World): Step => ({ world: { ...w, envelope: true, zone: w.zone === 'trap' ? null : w.zone, streak: 0 }, event: 'envelope' });

import type { Dress } from './data';
import { level, trapGain, MAX_LEVEL, MAX_MISSES, type Event, type World } from './sim';

export const fmt = (n: number) => Math.floor(n).toLocaleString('en');

/** One short line per event. The lesson is in the second sentence. */
export function caption(e: Event, w: World, d: Dress): string {
  switch (e) {
    case 'start-belt': return `The belt starts on “${d.factory}”. Now walk away and watch the ${d.unit} keep coming.`;
    case 'enter-factory': return `Back at the belt. It never needed you.`;
    case 'factory-lap': return `Your lap added nothing the belt wouldn’t. A factory is worth its output, not your time.`;
    case 'leave-factory': return `You left. The ${d.unit} keep piling up anyway. Automate it, and check the pile now and then.`;
    case 'enter-craft': return `“${d.craft}”. Tap or press Space to jump each hurdle.`;
    case 'craft-clear': return `Clean jump. Your ${d.gain} grows a little.`;
    case 'craft-level': return `Level ${level(w)}! Another hurdle, a faster track, and a bigger you. That’s craft.`;
    case 'craft-stalled': return `Level ${MAX_LEVEL} and the track stopped getting harder, so you stopped growing. Raise the bar, or retire this loop.`;
    case 'craft-stumble': return `Bump. Miss ${MAX_MISSES} in a row and you’re off the track (${w.missRun} of ${MAX_MISSES}).`;
    case 'craft-benched': return `Five bumps, so you’re off the track. Craft only grows you when you do the jumping. Come back and time it.`;
    case 'leave-craft': return `What you built on that track comes with you.`;
    case 'enter-trap': return `“${d.trap}”. You don’t have to do anything. It pays you anyway.`;
    case 'trap-pay': return `+${fmt(trapGain(w.streak - 1))} ${d.points}. Streak ${w.streak}. No bigger, a little dimmer.`;
    case 'trap-warn': return `Leave now and lose your ${w.streak}-payout streak?`;
    case 'leave-trap': return `The score stays on the board. Nothing else came with you.`;
    case 'envelope': return `Envelope built: “${d.envelope}”. The gate now opens only after a clean jump on the craft track.`;
    case 'trap-blocked': return `The gate’s shut. Earn your way in with a clean jump on the craft track.`;
    case 'trap-pay-fenced': return `One payout, then out. The score still moves. It just can’t eat your time any more.`;
  }
}

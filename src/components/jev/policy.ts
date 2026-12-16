// Elapsed wall time, not a frame count: a dropped frame cannot slow either lane.
export const durations = [2000, 80] as const;
export function raceProgress(ms: number, instant = false) {
  return durations.map(limit => instant ? 1 : Math.max(0, Math.min(ms / limit, 1)));
}

export const examples = [
  { name: 'Ask about audio', prompt: 'What would you check first if the sound cuts out again?', match: 92, owns: 35 },
  { name: 'Fix the audio bug', prompt: 'Fix the dropout in the audio player and rerun the test.', match: 92, owns: 96 },
  { name: 'Start a new module', prompt: 'Start a separate project to build a captions editor.', match: 46, owns: 12 },
  { name: 'Missing final note', prompt: 'Can we close Audio? Its neighbour says “Done.” Audio left no note.', match: null, owns: null },
] as const;

export const destinations = ['Main chat', 'Audio worker', 'New coordinator', 'Blocked cleanup'];
export const threshold = 70;

// A teaching slice: the audio cases have passed v12's general follow-up checks.
// Project creation and cleanup are separate branches, not low-score fallbacks.
export function decide(index: number, veto: boolean, owns: number | null = examples[index].owns) {
  if (index === 3) return {
    port: 3, reason: veto
      ? 'No final note from Audio. Code keeps the tab open without asking Jev.'
      : 'Hold for review in this example. The shared check can see “Done” next door; v12 lacks the missing-note veto.',
  };
  if (index === 2) return { port: 2, reason: 'The request explicitly starts a separate project. Suggest a new lead instead of reusing Audio.' };
  if (veto && (owns === null || owns < threshold))
    return { port: 0, reason: 'Audio wins the ranking but fails the 70% ownership check. Answer here instead.' };
  return { port: 1, reason: veto
    ? 'Audio owns the repair. Both checks pass, so the main agent can propose a handoff.'
    : index === 0 ? 'Wrong handoff. Audio wins the ranking, but the user only asked for advice.'
    : 'Audio wins the ranking. The earlier rule proposes a handoff without checking ownership.' };
}

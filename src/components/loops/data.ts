/** Content for entry 076's two figures. Shared by the server markup and the client script. */

export type Answer = boolean | null;
export type Kind = 'factory' | 'craft' | 'stalled' | 'trap';

/** Q1: would you lose something if it were done for you? Q2: does anything survive losing the score? Q3: does it get harder as you improve? */
export const questions = [
  'If something else did this for you, would you lose anything you care about?',
  'If the score, streak or reward vanished tomorrow, would something you value still be there?',
  'Does it ask more of you as you get better?',
] as const;

export function classify([handover, remains, harder]: Answer[]): Kind | null {
  if (remains === false) return 'trap';
  if (handover === false && remains) return 'factory';
  if (handover && remains && harder !== null) return harder ? 'craft' : 'stalled';
  return null;
}

/** Which questions decide the result so far (used to show the reader the path the logic took). */
export function decisive(a: Answer[]): number[] {
  if (a[1] === false) return [1];
  if (a[0] === false && a[1]) return [0, 1];
  if (a[0] && a[1] && a[2] !== null) return [0, 1, 2];
  return [];
}

export const verdicts: Record<Kind, { name: string; rule: string }> = {
  factory: { name: 'Factory', rule: 'It’s worth its output. Take yourself out: automate it, cap it, and let a separate check grade it.' },
  craft: { name: 'Craft', rule: 'It’s worth what it changes in you. Keep the reps. Raise the challenge as you improve.' },
  stalled: { name: 'Craft, stalled', rule: 'It used to change you. Now it’s routine. Raise the difficulty, change one constraint, or retire it.' },
  trap: { name: 'Trap', rule: 'Nothing worth keeping survives losing the score. Remove the cue, cap it, or wrap it in an envelope.' },
};

export interface Preset { label: string; answers: [boolean, boolean, boolean]; move: string }
export interface Domain { id: string; name: string; presets: Preset[]; dress: Dress }

export const domains: Domain[] = [
  {
    id: 'workout', dress: { factory: 'Logging sets', unit: 'sets logged', craft: 'Progressive overload', gain: 'strength', trap: 'Step streak at 11 pm', points: 'steps', envelope: 'Add weight only after clean reps and 7 h of sleep' }, name: 'Workout',
    presets: [
      { label: 'Typing every set into a training app', answers: [false, true, false], move: 'Automate or simplify the log. Save your attention for the lift.' },
      { label: 'Adding weight when last week’s reps were clean', answers: [true, true, true], move: 'Keep it. Plan deloads as stops, and treat pain as the cord that halts the line.' },
      { label: 'Walking at 11 pm to save the step streak', answers: [true, false, false], move: 'Sleep comes first. Swap the streak for an envelope you won’t break.' },
    ],
  },
  {
    id: 'social', dress: { factory: 'Booking the dinner', unit: 'dinners booked', craft: 'Listening, hard week', gain: 'trust', trap: 'Instant replies', points: 'messages', envelope: 'One unhurried, phone-free conversation a week' }, name: 'Social',
    presets: [
      { label: 'Organizing the monthly dinner', answers: [false, true, false], move: 'Make it a recurring invite. Automate the logistics, not the dinner.' },
      { label: 'Listening to a friend through a hard week', answers: [true, true, true], move: 'Never delegate this one. Check in when you said you would.' },
      { label: 'Answering every group-chat ping within minutes', answers: [true, false, false], move: 'Batch it twice a day. Watch whether anyone notices.' },
    ],
  },
  {
    id: 'games', dress: { factory: 'Material farming', unit: 'materials', craft: 'Nailing the corner', gain: 'racing line', trap: 'Login streak', points: 'streak points', envelope: 'Play only sessions you’d choose without the reward' }, name: 'Games',
    presets: [
      { label: 'Farming materials for the next upgrade', answers: [false, true, false], move: 'If you’d pay to skip it, it isn’t the game. Skip it, or find a game without it.' },
      { label: 'Retrying one corner until you nail the line', answers: [true, true, true], move: 'Keep it. When the corner is easy, pick a harder one.' },
      { label: 'Logging in to keep a daily reward streak', answers: [true, false, false], move: 'Mute the notifications for a week. If you don’t miss the game itself, it was the streak.' },
    ],
  },
  {
    id: 'career', dress: { factory: 'Status report', unit: 'reports', craft: 'Problems past your level', gain: 'skill', trap: 'Unused credentials', points: 'badges', envelope: 'Each quarter, ship something a stranger uses' }, name: 'Career',
    presets: [
      { label: 'Writing the weekly status report', answers: [false, true, false], move: 'Generate it from what you shipped. Spend the hour on the work.' },
      { label: 'Taking problems a little beyond what you can do alone', answers: [true, true, true], move: 'Keep it, and ask for a reviewer, not a bigger pile.' },
      { label: 'Collecting credentials you never use on a real problem', answers: [true, false, false], move: 'Use the next one on a real problem within a month, or skip it.' },
    ],
  },
  {
    id: 'ai', dress: { factory: 'Dependency bumps', unit: 'updates merged', craft: 'Debugging the hard one', gain: 'debugging skill', trap: 'The merged counter', points: 'changes merged', envelope: 'Merge only what traces to a real user problem' }, name: 'AI work',
    presets: [
      { label: 'An agent drafts the weekly dependency bumps', answers: [false, true, false], move: 'Cap its open changes. Let a separate check grade them. Read only what the check flags.' },
      { label: 'Debugging a hard failure, with an agent as a second pair of eyes', answers: [true, true, true], move: 'Do the diagnosis yourself. Hand over the typing.' },
      { label: 'Watching the merged-changes counter climb', answers: [true, false, false], move: 'Replace the counter with changes people still use a month later.' },
    ],
  },
];

/** How the slime world is labelled for each area of life. */
export interface Dress { factory: string; unit: string; craft: string; gain: string; trap: string; points: string; envelope: string }

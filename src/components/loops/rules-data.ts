/**
 * Jon Williams's nine principles of loop engineering, with his one-liners quoted verbatim from
 * https://jonathannen.com/principles-of-loop-engineering/ and translated off the keyboard.
 * "ai" paraphrases the mechanism he describes; the other lenses are ours.
 */
export type Lens = 'life' | 'workout' | 'games' | 'ai';
export const lenses: { id: Lens; name: string }[] = [
  { id: 'life', name: 'Life' },
  { id: 'workout', name: 'Workout' },
  { id: 'games', name: 'Games' },
  { id: 'ai', name: 'His AI agents' },
];

export interface Rule { name: string; quote: string; say: Record<Lens, string> }

export const rules: Rule[] = [
  {
    name: 'Backpressure', quote: 'Stop making PRs when the queue is full.',
    say: {
      ai: 'Each agent loop has a cap on open changes and pauses at it. The slow end is him, reviewing.',
      life: 'Cap what’s open. No new project until one closes. Your slow end is attention.',
      workout: 'Your slow end is recovery. Don’t add volume while you’re still sore from the last block.',
      games: 'Don’t start a new game while three sit half-finished.',
    },
  },
  {
    name: 'Avoid cycles', quote: 'One owner per output, so loops don’t undo each other.',
    say: {
      ai: 'Two agents editing the same file undo each other. He gives each output one owner and pauses on merge conflicts.',
      life: 'One owner per shared chore. When two people half-own the dishes, nobody does them, or both do.',
      workout: 'Follow one programme at a time. Your coach’s plan and an app’s plan will undo each other.',
      games: 'One shot-caller per match. Two voices giving orders undo each other.',
    },
  },
  {
    name: 'Close the loop', quote: 'Get feedback on what ships.',
    say: {
      ai: 'An agent watches real user sessions, finds what broke, and fixes it.',
      life: 'A week after advice or a favour, ask how it actually landed.',
      workout: 'Film the lift or note how it felt. The number on the bar isn’t the feedback.',
      games: 'Watch the replay, not just the rank.',
    },
  },
  {
    name: 'One purpose each', quote: 'One measurable purpose each. Don’t tack extras on the end.',
    say: {
      ai: 'No mega loops. Docs get their own loop instead of riding on the feature loop.',
      life: 'A dinner with a friend isn’t also a pitch.',
      workout: 'An easy run is easy. A hard run is hard. Not both in one.',
      games: 'Practice to learn, or play to win. Don’t learn a new character in ranked.',
    },
  },
  {
    name: 'Fix the harness', quote: 'Keep the harness in the repo and fixes compound.',
    say: {
      ai: 'Fix the instructions, not just the bug: “A change to the instructions applies to every change after it.”',
      life: 'Forget the same thing twice? Change the setup, such as a hook by the door, instead of apologising again.',
      workout: 'Pack the gym bag the night before. Fix the setup, not your morning willpower.',
      games: 'Fix your settings once instead of fumbling the same input every match.',
    },
  },
  {
    name: 'Subtract', quote: 'If no loop can remove code, the loop is incomplete.',
    say: {
      ai: 'A refactor loop removes code. He prunes the harness too: last quarter’s essential hook is this quarter’s noise.',
      life: 'Each month, cancel one subscription or one commitment.',
      workout: 'Drop the exercise that hurts and teaches you nothing.',
      games: 'Uninstall the game you only open for the daily reward.',
    },
  },
  {
    name: 'Fast feedback', quote: 'The later the measure, the more there is to revert.',
    say: {
      ai: 'A lint check runs after every write. CI went from 10 minutes to 90 seconds.',
      life: 'Don’t overhaul your life after one bad day. The slower the signal, the smaller the correction.',
      workout: 'A short weekly check-in beats a big test every six months.',
      games: 'Drill one situation with instant retries instead of waiting a whole match for one rep.',
    },
  },
  {
    name: 'Rules from outside', quote: 'The loop cannot rewrite its own instructions. Another loop can.',
    say: {
      ai: 'A supervisor loop edits the instructions of the loops below it. Reviewers run on a different model.',
      life: 'Set the budget when you’re calm, not at the checkout.',
      workout: 'Plan next week on Sunday, not halfway through a set.',
      games: 'Decide your stop time before the first match, not mid-tilt.',
    },
  },
  {
    name: 'A kill switch', quote: 'A number that pauses the loop, and a way to stop it by hand.',
    say: {
      ai: 'A change graded below an A can’t merge itself. Like Toyota’s andon cord: stop the line, fix the tool, carry on.',
      life: 'Pick a number that pauses things, such as two nights under six hours of sleep: cancel what’s optional.',
      workout: 'Sharp pain is the cord. Stop the set.',
      games: 'Two losses in a row and you’re done for the night.',
    },
  },
];

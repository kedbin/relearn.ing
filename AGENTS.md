# AGENTS.md: how to work on relearn.ing

This is the single source of truth for AI agents and helpers in this repository. `CLAUDE.md` imports it. If another document disagrees with this file, this file wins. Fix the other document, or flag the conflict to the owner.

Read these before you change anything:
- [docs/DESIGN.md](docs/DESIGN.md): visual direction. It is editorial, precise and quiet, uses no React, and must respect reduced motion.
- [docs/COLOR.md](docs/COLOR.md): palette roles and the two colour gates. Run `npm run colors:check`.

## 1. Workflow

- **Work in a clean branch and worktree** created from `origin/main`. Name it `journal/<slug>` or `project/<slug>`. Leave other people's uncommitted changes in any checkout alone.
- **Review before publishing.** Don't push, deploy, upload video or post to social media until the owner has seen a preview and approved it. A local preview of the production build (`npm run build && npx astro preview --host 127.0.0.1 --port <port>`) is how you hand work over.
- **Keep the diff to what the task needs.** Restore generated `.astro/` files you didn't mean to change.
- **Report honestly.** Give the branch, the worktree path, the preview command, the checks you ran with their results, and what you couldn't verify, such as listening, physical phones, Safari and Firefox.

## 2. Journal entries

- **Next number:** `npm run journal:next`. Files live at `src/content/journal/entry-NNN.md`. The schema is in `src/content.config.ts`.
- **Frontmatter:**
  - `title`, `date`, `summary`, `status: "Published"`, `category`, `highlights: []` and `draft`.
  - `category` takes the form `Relearn Life|Engineering|Work / Topic`.
  - Set `publish_social: false` and leave `linkedin`/`threads` empty until the owner approves.
  - `draft: true` hides the entry from production builds.
- **Check:** `node scripts/check-journal-entry.mjs --entry entry-NNN`.
- **Interactive figures:**
  - Place a marker such as `<div data-x="name"></div>` in the markdown.
  - Split the rendered slot in a wrapper component, as `src/components/score/Score.astro` does.
  - Wire the wrapper in `src/pages/journal/[...slug].astro` with an `entry.id === 'entry-NNN'` branch.
  - Throw a build error if the expected markers are missing.

## 3. Editorial standard

- **One takeaway.** Write it as one sentence before you draft. It must name what the reader should *do differently*. Lead with it. Every section must earn its place with evidence for the takeaway, a sharp distinction inside it, or a concrete daily-life action. Cut sections that restate it, and cut side-theses. If a reader can't say what the piece is about after the first screen, rewrite.
- **Concrete over abstract.** Every concept needs a tangible example from daily life: AI work, games, workouts, social life, career. When the source is about AI, show the idea outside AI first (body, inbox, friendships), then use AI as supporting evidence. Otherwise readers file it as an AI-only problem.
- **Give the reader something to check.** For a category the reader must recognise in their own life, give two or three plain signs they can test, not just a definition.
- **No invented personal anecdotes.** First-person lines are opinions, questions or clearly marked hypotheticals ("Suppose…").
- **Evidence is linked and exact.** Quote only what you fetched and read. Say plainly when a source is weak, for example one author, a preprint, a vendor, or self-reported. Verify names against the source. A URL handle is not a name.
- **Voice:** brief, warm, curious, tasteful. Use questions to the reader. No hype, puns or sob stories.

## 4. Interactive figures

- **They must explain visually.** The reader should *see* the idea change as they act. Clicking a button to reveal text isn't enough. Prefer explorable, playful scenes, such as a small Three.js world the reader steers, when they carry the argument better than prose.
- **Fast, polished feedback.** Every input gets a visible response within about a second, and each idea's payoff lands within about 10 seconds of play. Never make the reader wait on a long automatic animation. If an idea depends on effort, make the reader act (tap or jump), and if it depends on passivity, let it happen to them. Finish with game feel: soft shadows, squash and landing effects, a camera that follows the action, and an on-stage prompt that says what to press. Failure must resolve, never loop: after a few misses, end the attempt with a clear message (entry 076 benches the slime after five bumps). Playtest with a scripted bot, including a player who does nothing, and look at screenshots of each state.
- **Stack:** small vanilla TypeScript custom elements with server-rendered markup. Use Three.js 0.187 for 3D. No React.
- **Colour:**
  - Use palette roles only.
  - Canvas and Three.js read colours through `readPalette(host)` (see `src/components/article/kindle/scene-palette.ts`).
  - Rebuild materials when `html.dark` toggles, so day and night both work.
- **Motion and performance:**
  - Render on demand: no idle render loop.
  - Pause when the figure is off-screen or the tab is hidden.
  - Honour `prefers-reduced-motion`.
- **Fallbacks and controls:**
  - Without JavaScript or WebGL, show a meaningful text or static fallback.
  - Controls need keyboard, touch and pointer input, with tap targets of at least 40 px.
  - Mark inputs `ph-no-capture` and store nothing unless asked.
- **Honest labels:** illustrative data must say so on the figure.
- **QA before handoff:**
  - Use headless Chromium at 1440 (light), 390 (light) and 320 (dark).
  - Require zero horizontal overflow, zero page or console errors, and the main interactions asserted.
  - Inspect the screenshots yourself and iterate. A passing script alone isn't enough.

## 5. Narration (AI voice)

Follow the owner's private Voxtral playbook, `~/EDRIAN-VOXTRAL-PLAYBOOK.md`, for consent, privacy, the saved voice and the model. Never put voice IDs, keys, raw takes or reference audio in this repository.

- **Chunking for an even tempo:**
  - Synthesize **2–3 sentence chunks**, about 10–20 seconds each, never single sentences. One-sentence takes reset the prosody every line and sound uneven.
  - Use **one steady delivery cue per section**, not a new emotion every line.
  - Spell out numbers.
  - The speech API has no seed, so consistency comes from chunk size and steady cues.
  - Use `phoneme_hints` for names that are hard to pronounce.
- **Checking:**
  - Transcribe every chunk with Voxtral ASR and diff it against the script.
  - Retake or reword only the chunks that actually differ.
  - Also transcribe the final encoded file.
- **Mastering:**
  - Light spectral cleanup and rumble high-pass, with no hard gates.
  - Trim gently so final consonants survive.
  - Match measured loudness, then apply a limiter.
  - Output 48 kHz mono 128 kbps MP3, about −19 to −20 LUFS integrated, true peak ≤ −2 dBTP.
  - Report duration, LUFS, true peak, LRA, gaps and the hiss proxy (`~/.local/share/representation-film/qa/voice-qa`).
- **Publishing:**
  - Put the file at `public/audio/entry-NNN.mp3` and set `audioUrl`.
  - `*.mp3` there is gitignored, so commit with `git add -f`.
  - Add the visible disclosure line under the player: "AI narration in my own voice."
  - Check that byte-range requests return `206`.
- **Approval:** the owner approves by listening. Numbers and transcripts never certify a voice.

## 6. Verify before handoff

```sh
npm run build            # colour source gate + Astro build + shipped-colour gate
npm run test:run         # node tests + vitest
node scripts/check-journal-entry.mjs --entry entry-NNN
git diff --check
```

Add a vitest test for any non-trivial figure logic next to the component.

## 7. Keep this file current

When the owner corrects how the work should be done, update this file in the same change. Delete rules that are obsolete or contradicted. Don't leave them as history; git keeps the history. Keep the file short enough to read in full before every task.

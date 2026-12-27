import { describe, expect, it } from 'vitest';
import { enhanceAudioPlayer } from '../audio-player';

// Behavioral tests for the narration player's error/retry state machine. jsdom does not
// implement media playback, so the audio element's surface is stubbed — but the stub mirrors
// the WHATWG media element behavior the player relies on, because a stub that violates the
// spec certifies control flow no real browser exhibits (a previous version of this stub let
// load() keep paused=false, which hid a retry that never attempted play()). Fixture mirrors
// AudioPlayer.astro markup.
//
// Stub fidelity (html.spec.whatwg.org/multipage/media.html):
// - load() (media element load algorithm): sets paused=true, currentTime=0, duration=NaN,
//   playbackRate=defaultPlaybackRate, error=null, and rejects pending play() promises with an
//   AbortError DOMException. The spec queues the timeupdate for the position reset as a task;
//   the stub dispatches it synchronously — the player's handlers are insensitive to that.
// - play() (internal play steps): sets paused=false synchronously; the returned promise
//   settles when playback actually starts ('playing') or is aborted (pause/load/error).
// - pause() (internal pause steps, when not already paused): sets paused=true, rejects a
//   pending play() promise with AbortError, queues a timeupdate, then fires 'pause'
//   (WHATWG internal pause steps: "Queue a media element task: Fire an event named
//   timeupdate at the element. Fire an event named pause at the element.").

function setup(opts: { genuineError?: boolean } = {}) {
  document.body.innerHTML = `
    <div class="audio-player" data-audio-player data-title="Listen">
      <div class="ap-ui">
        <audio preload="metadata" data-audio data-src="/audio/x.mp3"></audio>
        <button type="button" data-toggle aria-label="Play narration" aria-pressed="false">
          <svg data-icon="loading" class="hidden"></svg>
          <svg data-icon="pause" class="hidden"></svg>
          <svg data-icon="play"></svg>
        </button>
        <div class="min-w-0 flex-1">
          <span data-label>Listen</span>
          <span><span data-time>0:00</span> / <span data-duration>0:00</span></span>
          <div class="group relative h-10">
            <div data-fill></div>
            <div data-thumb></div>
            <input type="range" data-seek min="0" max="0" value="0" disabled aria-label="Seek narration" />
          </div>
        </div>
        <button type="button" data-speed>1×</button>
      </div>
    </div>`;
  const root = document.querySelector<HTMLElement>('[data-audio-player]')!;
  const audio = root.querySelector<HTMLAudioElement>('[data-audio]')!;
  const toggle = root.querySelector<HTMLButtonElement>('[data-toggle]')!;
  const seek = root.querySelector<HTMLInputElement>('[data-seek]')!;
  const speed = root.querySelector<HTMLButtonElement>('[data-speed]')!;
  const label = root.querySelector<HTMLElement>('[data-label]')!;
  const timeEl = root.querySelector<HTMLElement>('[data-time]')!;
  const visibleIcon = () =>
    (['loading', 'pause', 'play'] as const).find(
      (k) => !root.querySelector<SVGElement>(`[data-icon="${k}"]`)!.classList.contains('hidden'),
    )!;

  const media = {
    paused: true,
    duration: NaN as number,
    currentTime: 0,
    playbackRate: 1,
    defaultPlaybackRate: 1,
    error: null as { code: number } | null,
  };
  const calls = { load: 0, play: 0, pause: 0 };
  let pending: { resolve: () => void; reject: (e: unknown) => void } | null = null;
  const abort = () => new DOMException('The play() request was interrupted.', 'AbortError');
  const settle = (ok: boolean) => {
    const p = pending;
    pending = null;
    if (p) (ok ? p.resolve : p.reject)(ok ? undefined : abort());
  };

  Object.defineProperties(audio, {
    paused: { get: () => media.paused, configurable: true },
    duration: { get: () => media.duration, configurable: true },
    currentTime: {
      get: () => media.currentTime,
      set: (v: number) => { media.currentTime = v; },
      configurable: true,
    },
    playbackRate: {
      get: () => media.playbackRate,
      set: (v: number) => { media.playbackRate = v; },
      configurable: true,
    },
    defaultPlaybackRate: {
      get: () => media.defaultPlaybackRate,
      set: (v: number) => { media.defaultPlaybackRate = v; },
      configurable: true,
    },
  });

  audio.load = () => {
    calls.load++;
    settle(false);
    const moved = media.currentTime !== 0;
    media.paused = true;
    media.currentTime = 0;
    media.duration = NaN;
    media.playbackRate = media.defaultPlaybackRate;
    media.error = null;
    if (moved) audio.dispatchEvent(new Event('timeupdate'));
  };
  audio.play = () => {
    calls.play++;
    // genuineError mode models a dead source: the error attribute is set and play() rejects.
    if (opts.genuineError && media.error) return Promise.reject(new Error('media error'));
    media.paused = false;
    return new Promise<void>((resolve, reject) => { pending = { resolve, reject }; });
  };
  audio.pause = () => {
    calls.pause++;
    if (media.paused) return;
    media.paused = true;
    settle(false);
    audio.dispatchEvent(new Event('timeupdate'));
    audio.dispatchEvent(new Event('pause'));
  };
  audio.addEventListener('playing', () => settle(true));
  audio.addEventListener('error', () => settle(false));

  enhanceAudioPlayer(root);
  return { root, audio, toggle, seek, speed, label, timeEl, media, calls, visibleIcon };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('audio player error recovery', () => {
  it('a media error leaves the toggle enabled as a retry control, not a dead disabled button', () => {
    const { audio, toggle, label } = setup();
    audio.dispatchEvent(new Event('error'));
    expect(toggle.disabled).toBe(false);
    expect(toggle.getAttribute('aria-label')).toBe('Retry narration');
    expect(label.textContent).toBe('Audio unavailable');
  });

  it('keeps seek and speed disabled while there is no playable media', () => {
    const { audio, seek, speed } = setup();
    audio.dispatchEvent(new Event('error'));
    expect(seek.disabled).toBe(true);
    expect(speed.disabled).toBe(true);
  });

  it('clicking retry reloads the source and plays, and metadata re-enables the controls', () => {
    const { audio, toggle, seek, media, calls } = setup();
    audio.dispatchEvent(new Event('error'));
    toggle.click();
    expect(calls.load).toBe(1);
    expect(calls.play).toBe(1);
    media.duration = 178;
    audio.dispatchEvent(new Event('loadedmetadata'));
    audio.dispatchEvent(new Event('playing'));
    expect(seek.disabled).toBe(false);
    expect(toggle.getAttribute('aria-label')).toBe('Pause narration');
  });

  it('a retry that fails too returns to the honest error state', () => {
    const { audio, toggle, label } = setup();
    audio.dispatchEvent(new Event('error'));
    toggle.click();
    audio.dispatchEvent(new Event('error'));
    expect(label.textContent).toBe('Audio unavailable');
    expect(toggle.getAttribute('aria-label')).toBe('Retry narration');
    expect(toggle.disabled).toBe(false);
  });

  it('a normal play click does not reload the source', () => {
    const { toggle, calls } = setup();
    toggle.click();
    expect(calls.play).toBe(1);
    expect(calls.load).toBe(0);
  });

  it('a retry keeps the playback speed the listener chose (load() resets playbackRate to defaultPlaybackRate)', () => {
    const { audio, toggle, speed, media } = setup();
    speed.click();
    speed.click(); // 1× -> 1.25× -> 1.5×
    expect(media.playbackRate).toBe(1.5);
    audio.dispatchEvent(new Event('error'));
    toggle.click();
    expect(media.playbackRate).toBe(1.5);
    expect(speed.textContent).toBe('1.5×');
  });

  it('a retry clears stale readouts while the source reloads', () => {
    const { audio, toggle, seek, media } = setup();
    media.duration = 178;
    audio.dispatchEvent(new Event('loadedmetadata'));
    expect(seek.disabled).toBe(false);
    audio.dispatchEvent(new Event('error'));
    toggle.click();
    // load() reset the element's duration; the UI must not offer the stale one meanwhile.
    expect(seek.disabled).toBe(true);
    expect(seek.max).toBe('0');
  });

  it('a spurious late error during playback clears once the clock keeps advancing', () => {
    const { audio, toggle, label, seek, media } = setup();
    media.duration = 178;
    audio.dispatchEvent(new Event('loadedmetadata'));
    toggle.click();
    audio.dispatchEvent(new Event('playing'));
    // Firefox fires a late error just after a recovered retry while playback continues.
    audio.dispatchEvent(new Event('error'));
    expect(label.textContent).toBe('Audio unavailable');
    // One advancing tick is not enough: it can be a last event queued around a genuine
    // failure. Sustained advancement is what proves the element is alive.
    media.currentTime = 0.5;
    audio.dispatchEvent(new Event('timeupdate'));
    expect(label.textContent).toBe('Audio unavailable');
    media.currentTime = 0.75;
    audio.dispatchEvent(new Event('timeupdate'));
    expect(label.textContent).toBe('Listen · 3 min');
    expect(toggle.getAttribute('aria-label')).toBe('Pause narration');
    expect(seek.disabled).toBe(false);
  });

  it('a spurious late error followed by a user pause clears on the pause (spec-queued tick is proof of life)', () => {
    const { audio, toggle, label, seek, media } = setup();
    media.duration = 178;
    audio.dispatchEvent(new Event('loadedmetadata'));
    toggle.click();
    audio.dispatchEvent(new Event('playing'));
    media.currentTime = 10;
    audio.dispatchEvent(new Event('timeupdate'));
    // Spurious late error while playback continues (the Firefox trace).
    audio.dispatchEvent(new Event('error'));
    expect(label.textContent).toBe('Audio unavailable');
    // User pauses. The spec queues one advancing timeupdate before the pause event; that
    // tick counts as tick 1 of the 2-tick heuristic. The pause handler must recognise the
    // advancing clock as proof of life and clear the latch — otherwise no further events
    // ever fire (the clock is stopped) and a healthy player stays "Audio unavailable".
    media.currentTime = 10.1;
    audio.pause();
    expect(media.error).toBeNull();
    expect(label.textContent).toBe('Listen · 3 min');
    expect(toggle.getAttribute('aria-label')).toBe('Play narration');
    expect(seek.disabled).toBe(false);
  });

  it('an error whose clock has stopped stays latched (a genuine failure)', () => {
    const { audio, label, media } = setup();
    media.duration = 178;
    audio.dispatchEvent(new Event('loadedmetadata'));
    audio.dispatchEvent(new Event('error'));
    // No playback progress: timeupdate repeats the same currentTime.
    audio.dispatchEvent(new Event('timeupdate'));
    expect(label.textContent).toBe('Audio unavailable');
  });

  it('a retry clicked while the element was playing attempts play(), not pause()', () => {
    // Under spec semantics load() sets paused=true, so the retry must reach play(); a stub
    // that lets load() keep paused=false makes the player pause instead and never retry.
    const { audio, toggle, media, calls } = setup();
    media.duration = 178;
    audio.dispatchEvent(new Event('loadedmetadata'));
    toggle.click();
    audio.dispatchEvent(new Event('playing'));
    media.currentTime = 150;
    audio.dispatchEvent(new Event('timeupdate'));
    audio.dispatchEvent(new Event('error'));
    toggle.click();
    expect(calls.load).toBe(1);
    expect(calls.play).toBe(2);
    expect(calls.pause).toBe(0);
  });

  it('a retry resumes from the saved position instead of restarting at 0:00', () => {
    const { audio, toggle, seek, timeEl, media } = setup();
    media.duration = 178;
    audio.dispatchEvent(new Event('loadedmetadata'));
    toggle.click();
    audio.dispatchEvent(new Event('playing'));
    media.currentTime = 150;
    audio.dispatchEvent(new Event('timeupdate'));
    audio.dispatchEvent(new Event('error'));
    toggle.click();
    // load() reset the element's position (spec); the player saved it before reloading.
    expect(media.currentTime).toBe(0);
    media.duration = 178;
    audio.dispatchEvent(new Event('loadedmetadata'));
    expect(media.currentTime).toBe(150);
    expect(seek.value).toBe('150');
    expect(timeEl.textContent).toBe('2:30');
    audio.dispatchEvent(new Event('playing'));
    expect(toggle.getAttribute('aria-label')).toBe('Pause narration');
  });

  it('a retry after an error while paused also resumes from the saved position', () => {
    const { audio, toggle, seek, media } = setup();
    media.duration = 178;
    audio.dispatchEvent(new Event('loadedmetadata'));
    media.currentTime = 83;
    audio.dispatchEvent(new Event('timeupdate'));
    audio.dispatchEvent(new Event('error'));
    toggle.click();
    media.duration = 178;
    audio.dispatchEvent(new Event('loadedmetadata'));
    expect(media.currentTime).toBe(83);
    expect(seek.value).toBe('83');
  });

  it('a second click during a retry cancels it cleanly and keeps the position', () => {
    const { audio, toggle, timeEl, label, media, calls, visibleIcon } = setup();
    media.duration = 178;
    audio.dispatchEvent(new Event('loadedmetadata'));
    toggle.click();
    audio.dispatchEvent(new Event('playing'));
    media.currentTime = 150;
    audio.dispatchEvent(new Event('timeupdate'));
    audio.dispatchEvent(new Event('error'));
    toggle.click(); // retry #1: play() in flight
    toggle.click(); // second click cancels the retry instead of aborting its own play()
    expect(calls.pause).toBe(1);
    expect(media.paused).toBe(true);
    expect(visibleIcon()).toBe('play');
    expect(toggle.getAttribute('aria-label')).toBe('Play narration');
    expect(label.textContent).toBe('Listen');
    expect(timeEl.textContent).toBe('2:30');
    return flush().then(() => {
      // The aborted play()'s rejection must not leave the loading spinner stuck.
      expect(visibleIcon()).toBe('play');
      toggle.click(); // play again: resumes from the saved position
      expect(calls.play).toBe(3);
      media.duration = 178;
      audio.dispatchEvent(new Event('loadedmetadata'));
      expect(media.currentTime).toBe(150);
      audio.dispatchEvent(new Event('playing'));
      expect(toggle.getAttribute('aria-label')).toBe('Pause narration');
    });
  });

  it("a stale play() rejection does not clear a newer retry's loading state", async () => {
    const { audio, toggle, media, calls, visibleIcon } = setup();
    audio.dispatchEvent(new Event('error'));
    toggle.click(); // retry #1: play P1 in flight
    audio.dispatchEvent(new Event('error')); // retry #1 fails; P1 is rejected (AbortError)
    toggle.click(); // retry #2 starts while P1's rejection is still queued
    expect(calls.load).toBe(2);
    expect(visibleIcon()).toBe('loading');
    await flush();
    await flush();
    // P1's stale catch must not flip the UI out of retry #2's loading state.
    expect(visibleIcon()).toBe('loading');
    expect(toggle.getAttribute('aria-label')).toBe('Play narration');
    expect(media.paused).toBe(false);
  });

  it('a genuine error stays latched through a single advancing tick and still offers retry', () => {
    const { audio, toggle, seek, label, media, calls } = setup({ genuineError: true });
    media.duration = 178;
    audio.dispatchEvent(new Event('loadedmetadata'));
    toggle.click();
    audio.dispatchEvent(new Event('playing'));
    media.currentTime = 10;
    audio.dispatchEvent(new Event('timeupdate'));
    // Genuine failure: the error attribute is set and the clock stops for good.
    media.error = { code: 2 };
    audio.dispatchEvent(new Event('error'));
    expect(label.textContent).toBe('Audio unavailable');
    // One last tick queued around the failure must not make the dead player look alive.
    media.currentTime = 10.25;
    audio.dispatchEvent(new Event('timeupdate'));
    expect(label.textContent).toBe('Audio unavailable');
    expect(toggle.getAttribute('aria-label')).toBe('Retry narration');
    expect(seek.disabled).toBe(true);
    toggle.click();
    expect(calls.load).toBe(1);
  });

  it('a failed retry puts the saved position back on the readouts and the next retry resumes from it', async () => {
    const { audio, toggle, timeEl, label, media } = setup();
    media.duration = 178;
    audio.dispatchEvent(new Event('loadedmetadata'));
    toggle.click();
    audio.dispatchEvent(new Event('playing'));
    media.currentTime = 150;
    audio.dispatchEvent(new Event('timeupdate'));
    audio.dispatchEvent(new Event('error'));
    toggle.click(); // retry #1
    expect(timeEl.textContent).toBe('0:00');
    audio.dispatchEvent(new Event('error')); // retry #1 fails too
    expect(label.textContent).toBe('Audio unavailable');
    expect(timeEl.textContent).toBe('2:30');
    await flush();
    toggle.click(); // retry #2 resumes from the same spot
    media.duration = 178;
    audio.dispatchEvent(new Event('loadedmetadata'));
    expect(media.currentTime).toBe(150);
  });
});

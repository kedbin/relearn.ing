import { formatClock, minutesLabel, nextSpeed, speedLabel } from './article-utils';

/**
 * Client behavior for the inline narration player (markup in AudioPlayer.astro).
 * Extracted from the component's inline script so the state machine is unit-testable.
 */

const SEEK: Record<string, number> = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30 };

export function enhanceAudioPlayer(root: HTMLElement) {
  if (root.dataset.ready !== undefined) return;
  root.dataset.ready = '';
  const $ = <T extends Element>(s: string) => root.querySelector<T>(s)!;
  const audio = $<HTMLAudioElement>('[data-audio]');
  const toggle = $<HTMLButtonElement>('[data-toggle]');
  const speed = $<HTMLButtonElement>('[data-speed]');
  const seek = $<HTMLInputElement>('[data-seek]');
  const label = $<HTMLElement>('[data-label]');
  const timeEl = $<HTMLElement>('[data-time]');
  const durEl = $<HTMLElement>('[data-duration]');
  const fill = $<HTMLElement>('[data-fill]');
  const thumb = $<HTMLElement>('[data-thumb]');
  const icons = {
    loading: $<SVGElement>('[data-icon="loading"]'),
    pause: $<SVGElement>('[data-icon="pause"]'),
    play: $<SVGElement>('[data-icon="play"]'),
  };
  const title = root.dataset.title || 'Listen';
  const ui = $<HTMLElement>('.ap-ui');

  const s = { playing: false, loading: false, error: false, time: 0, duration: 0, rate: 1 };
  // Position saved across a retry. load() resets currentTime to 0 (WHATWG media element load
  // algorithm), so a retry restores it on the next loadedmetadata/durationchange, which always
  // precede playback.
  let pendingResume: number | null = null;
  // True while a retry's play() promise is in flight. A second toggle click in that window
  // cancels the retry cleanly instead of aborting its own play() mid-flight.
  let retrying = false;
  // Epoch counter: a play() rejection only clears the loading state when no newer attempt has
  // started since (load() and pause() reject pending play promises with AbortError).
  let attempt = 0;
  // Consecutive advancing timeupdate events seen while the error state is latched.
  let advancingTicks = 0;

  function render() {
    const { playing, loading, error, time, duration, rate } = s;
    const icon = loading && !playing ? 'loading' : playing ? 'pause' : 'play';
    for (const [k, svg] of Object.entries(icons)) svg.classList.toggle('hidden', k !== icon);
    // The toggle stays enabled in the error state: it becomes the retry control, because a
    // dropped connection or aborted range request otherwise leaves the player dead until a
    // full page reload (the media element's error state never clears on its own).
    toggle.setAttribute('aria-label', error ? 'Retry narration' : playing ? 'Pause narration' : 'Play narration');
    toggle.setAttribute('aria-pressed', String(playing));
    if (playing) ui.dataset.playing = '';
    else delete ui.dataset.playing;
    const mins = minutesLabel(duration);
    label.textContent = error ? 'Audio unavailable' : mins ? `${title} · ${mins}` : title;
    timeEl.textContent = formatClock(time);
    durEl.textContent = formatClock(duration);
    const pct = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;
    fill.style.width = `${pct}%`;
    thumb.style.left = `${pct}%`;
    seek.max = String(duration || 0);
    seek.value = String(time);
    seek.disabled = error || !duration;
    seek.setAttribute('aria-valuetext', `${formatClock(time)} of ${formatClock(duration)}`);
    speed.disabled = error;
    speed.textContent = speedLabel(rate);
    speed.setAttribute('aria-label', `Playback speed ${speedLabel(rate)}. Change speed`);
  }

  const set = (patch: Partial<typeof s>) => {
    Object.assign(s, patch);
    render();
  };
  const setDuration = () => {
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
    set({ duration: audio.duration });
    if (pendingResume != null) {
      // Metadata for the retried source arrived: put the listener back where they were.
      const t = Math.min(pendingResume, audio.duration);
      pendingResume = null;
      audio.currentTime = t;
      set({ time: t });
    }
  };
  const jump = (t: number) => {
    const next = Math.max(0, Math.min(s.duration || 0, t));
    audio.currentTime = next;
    set({ time: next });
  };

  audio.addEventListener('loadedmetadata', setDuration);
  audio.addEventListener('durationchange', setDuration);
  audio.addEventListener('timeupdate', () => {
    const advanced = audio.currentTime > s.time;
    if (s.error) {
      // Firefox can fire a late, spurious error just after a recovered retry while the clock
      // keeps advancing; a genuine failure stops the clock. A single advancing tick can be
      // one last event queued around a genuine failure, so only sustained advancement (two
      // consecutive ticks) clears the latched error and resyncs from the element. The
      // element's error attribute is deliberately not consulted: in the documented Firefox
      // trace it was set (code 3) while playback audibly continued, so gating on it would
      // keep that spurious error latched forever.
      advancingTicks = advanced ? advancingTicks + 1 : 0;
      if (advancingTicks < 2) return;
      advancingTicks = 0;
      set({ time: audio.currentTime, error: false, playing: !audio.paused });
      return;
    }
    advancingTicks = 0;
    set(advanced ? { time: audio.currentTime, playing: !audio.paused } : { time: audio.currentTime });
  });
  audio.addEventListener('playing', () => {
    retrying = false;
    advancingTicks = 0;
    set({ loading: false, playing: true, error: false });
  });
  audio.addEventListener('pause', () => {
    // A pause event only fires when the element was actually playing (pause() on an
    // already-paused element is a no-op). If the error is latched but the clock advanced
    // since (advancingTicks > 0), the element is alive and the error was spurious — the
    // spec queues one final advancing timeupdate before the pause event, which counts as
    // tick 1 of the 2-tick heuristic and would otherwise leave a healthy player latched
    // forever with no further events to clear it. A genuine error stops the clock and
    // sets paused=true, so no pause event fires and the latch holds.
    if (s.error && advancingTicks > 0) {
      advancingTicks = 0;
      set({ playing: false, error: false, time: audio.currentTime });
      return;
    }
    set({ playing: false });
  });
  audio.addEventListener('waiting', () => set({ loading: true }));
  audio.addEventListener('canplay', () => set({ loading: false }));
  audio.addEventListener('ended', () => set({ playing: false, time: 0 }));
  audio.addEventListener('error', () => {
    retrying = false;
    advancingTicks = 0;
    // If a retry's reload failed, put the saved position back on the readouts (kept in
    // pendingResume for the next retry) instead of leaving the listener at 0:00.
    set({ error: true, loading: false, playing: false, ...(pendingResume != null ? { time: pendingResume } : {}) });
  });
  audio.src = audio.dataset.src ?? '';

  toggle.addEventListener('click', async () => {
    if (retrying) {
      // A second click while a retry's play() is in flight cancels it cleanly: pause() aborts
      // the pending play (spec: AbortError) and the listener keeps the saved position instead
      // of the retry being silently killed at 0:00 with no error message.
      retrying = false;
      attempt++;
      audio.pause();
      set({ loading: false, time: pendingResume ?? s.time });
      return;
    }
    if (s.error) {
      // load() resets the media element's error state and re-runs resource selection on the
      // same src, so a transient failure can recover without a page reload. It also resets
      // currentTime, duration and playbackRate (to defaultPlaybackRate), so save the position
      // for the setDuration restore above, clear the stale readouts, and keep
      // defaultPlaybackRate in sync (see the speed handler). If the retry fails too, the
      // error event fires again and the honest error state returns.
      pendingResume = s.time;
      set({ error: false, loading: true, time: 0, duration: 0 });
      audio.load();
      retrying = true;
      const mine = ++attempt;
      try {
        await audio.play();
      } catch {
        if (mine === attempt) {
          retrying = false; // refused outright: the next click plays instead of cancelling
          set({ loading: false });
        }
      }
      return;
    }
    if (!audio.paused) return audio.pause();
    set({ loading: true });
    const mine = ++attempt;
    try {
      await audio.play();
    } catch {
      if (mine === attempt) set({ loading: false });
    }
  });

  seek.addEventListener('input', () => {
    const t = parseFloat(seek.value);
    if (Number.isFinite(t)) jump(t);
  });
  seek.addEventListener('keydown', (e) => {
    if (e.key in SEEK) {
      e.preventDefault();
      jump(s.time + SEEK[e.key]);
    } else if (e.key === 'Home') {
      e.preventDefault();
      jump(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      jump(s.duration);
    }
  });

  speed.addEventListener('click', () => {
    s.rate = nextSpeed(s.rate);
    audio.playbackRate = s.rate;
    // load() (e.g. a retry after a network error) resets playbackRate to defaultPlaybackRate,
    // so keep the default in sync or a retry would silently drop the listener's chosen speed.
    audio.defaultPlaybackRate = s.rate;
    render();
  });

  // Stop playback when navigating away client-side.
  document.addEventListener('astro:before-swap', () => audio.pause(), { once: true });

  setDuration();
  render();
}

export function initAudioPlayers() {
  document.querySelectorAll<HTMLElement>('[data-audio-player]').forEach(enhanceAudioPlayer);
}

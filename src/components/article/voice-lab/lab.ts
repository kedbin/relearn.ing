import { DEFAULTS, compare, parseWhistle, seconds, wordAt, wordErrors, type PromptParams, type WhistleWord } from './model';

const MIC_LIMIT_MS = 15_000;
const SAMPLE_RATE = 16_000;

const PRESETS: Record<string, PromptParams> = {
  phone: DEFAULTS,
  compose: { ...DEFAULTS, thinkShare: 0.67 },
  // Assumptions, labeled as such in the figure: a desk typist and a prompt full of identifiers.
  code: { ...DEFAULTS, typeWpm: 80, speakWpm: 150, wer: 0.12, fixSeconds: 5, thinkShare: 0.5 },
};

/** Slider value -> model value (percent sliders store 0..100). */
const fromSlider: Record<keyof PromptParams, (v: number) => number> = {
  words: (v) => v, typeWpm: (v) => v, speakWpm: (v) => v, fixSeconds: (v) => v, finishSeconds: (v) => v,
  wer: (v) => v / 100, thinkShare: (v) => v / 100,
};
const toSlider = (k: keyof PromptParams, v: number) => (k === 'wer' || k === 'thinkShare' ? v * 100 : v);
const label: Partial<Record<keyof PromptParams, (v: number) => string>> = {
  words: (v) => `${v} words`, typeWpm: (v) => `${v} wpm`, speakWpm: (v) => `${v} wpm`,
  wer: (v) => `${+(v * 100).toFixed(1)}%`, fixSeconds: (v) => `${v} s`, thinkShare: (v) => `${Math.round(v * 100)}%`,
};

/** Decode any browser-playable audio into 16 kHz mono Float32 PCM, the format Whistle expects. */
async function toPcm(bytes: ArrayBuffer): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const buf = await ctx.decodeAudioData(bytes);
  if (buf.numberOfChannels === 1) return buf.getChannelData(0).slice();
  const out = new Float32Array(buf.length);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const ch = buf.getChannelData(c);
    for (let i = 0; i < ch.length; i++) out[i] += ch[i] / buf.numberOfChannels;
  }
  return out;
}

class VoiceLab extends HTMLElement {
  private params: PromptParams = { ...DEFAULTS };
  private worker: Worker | null = null;
  private loaded = false;
  private busy = false;
  private words: WhistleWord[] = [];
  private spans: HTMLElement[] = [];
  private raf = 0;
  private recorder: MediaRecorder | null = null;
  private micTimer = 0;
  private micUrl = '';
  private pending: { resolve: (v: any) => void; reject: (e: Error) => void } | null = null;

  private $ = <T extends Element>(sel: string) => this.querySelector(sel) as T;

  connectedCallback() {
    this.initExplorer();
    this.initWhistle();
  }

  disconnectedCallback() {
    cancelAnimationFrame(this.raf);
    this.worker?.terminate();
    this.recorder?.stream.getTracks().forEach((t) => t.stop());
    if (this.micUrl) URL.revokeObjectURL(this.micUrl);
  }

  // ───────── FIG. 02: typing vs talking ─────────
  private initExplorer() {
    this.querySelectorAll<HTMLInputElement>('input[data-p]').forEach((input) => {
      input.addEventListener('input', () => {
        const key = input.dataset.p as keyof PromptParams;
        this.params = { ...this.params, [key]: fromSlider[key](Number(input.value)) };
        this.setPreset(null);
        this.renderExplorer();
      });
    });
    this.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.preset === 'phone'));
      btn.addEventListener('click', () => {
        this.params = { ...PRESETS[btn.dataset.preset!] };
        this.syncSliders();
        this.setPreset(btn.dataset.preset!);
        this.renderExplorer();
      });
    });
    this.renderExplorer();
  }

  private setPreset(id: string | null) {
    this.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.preset === id)));
  }

  private syncSliders() {
    this.querySelectorAll<HTMLInputElement>('input[data-p]').forEach((input) => {
      const key = input.dataset.p as keyof PromptParams;
      input.value = String(toSlider(key, this.params[key]));
    });
  }

  private renderExplorer() {
    const c = compare(this.params);
    const max = Math.max(c.type.total, c.talk.total);
    const w = (v: number) => `${((v / max) * 100).toFixed(2)}%`;
    const seg = (id: string, v: number) => { const el = this.$<HTMLElement>(`[data-seg="${id}"]`); if (el) el.style.width = w(v); };
    seg('type-think', c.type.think); seg('type-enter', c.type.enter);
    seg('talk-think', c.talk.think); seg('talk-enter', c.talk.enter); seg('talk-fix', c.talk.fix);
    this.$<HTMLElement>('[data-tot="type"]').textContent = seconds(c.type.total);
    this.$<HTMLElement>('[data-tot="talk"]').textContent = seconds(c.talk.total);
    for (const [k, fmt] of Object.entries(label)) {
      const out = this.$<HTMLOutputElement>(`[data-out="${k}"]`);
      if (out && fmt) out.textContent = fmt(this.params[k as keyof PromptParams]);
    }

    const v = this.$<HTMLElement>('[data-verdict]');
    const head = c.speedup >= 1.05
      ? `Talking is <b>${c.speedup.toFixed(1)}×</b> faster for this prompt.`
      : c.speedup <= 0.95
        ? `Typing is <b>${(1 / c.speedup).toFixed(1)}×</b> faster for this prompt.`
        : 'Talking and typing come out <b>about even</b>.';
    const be = c.breakEvenFixSeconds;
    const sub = be === null
      ? 'With a perfect recognizer, only speaking speed and planning matter.'
      : be <= 0
        ? 'Even a free fix can’t save talking here: typing is already at least as fast.'
        : `Talking stops winning once a fix costs more than ${seconds(be)} per wrong word.`;
    v.innerHTML = `${head}<small>${sub}</small>`;
  }

  // ───────── FIG. 01: Whistle in the tab ─────────
  private initWhistle() {
    const run = this.$<HTMLButtonElement>('[data-run]');
    const record = this.$<HTMLButtonElement>('[data-record]');
    const stop = this.$<HTMLButtonElement>('[data-stop]');
    const audio = this.$<HTMLAudioElement>('[data-audio]');
    const supported = typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined' && typeof OfflineAudioContext !== 'undefined';
    if (!supported) {
      this.status('This browser can’t run the WebAssembly demo. The script on the left is what the clip says.');
      return;
    }
    run.hidden = false;
    this.syncSource();
    this.querySelectorAll<HTMLInputElement>('input[name="vl-src"]').forEach((r) => r.addEventListener('change', () => this.syncSource()));
    run.addEventListener('click', () => this.transcribeCurrent());
    record.addEventListener('click', () => this.startMic());
    stop.addEventListener('click', () => this.stopMic());
    audio.addEventListener('play', () => this.follow());
    audio.addEventListener('pause', () => cancelAnimationFrame(this.raf));
    audio.addEventListener('ended', () => { cancelAnimationFrame(this.raf); this.highlight(-1); });
  }

  private source(): 'clip' | 'mic' {
    return (this.$<HTMLInputElement>('input[name="vl-src"]:checked')?.value as 'clip' | 'mic') ?? 'clip';
  }

  private syncSource() {
    const mic = this.source() === 'mic';
    const canMic = !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
    this.$<HTMLButtonElement>('[data-record]').hidden = !mic || !canMic || this.dataset.state === 'recording';
    this.$<HTMLButtonElement>('[data-run]').hidden = mic;
    this.$<HTMLElement>('.script').closest('figure')!.toggleAttribute('hidden', mic);
    const audio = this.$<HTMLAudioElement>('[data-audio]');
    if (!mic) audio.src = '/voice-lab/narration-071-opening.mp3';
    else if (this.micUrl) audio.src = this.micUrl;
    else audio.removeAttribute('src');
    audio.hidden = mic && !this.micUrl;
    if (mic && !canMic) this.status('This browser doesn’t allow recording here. Use the narration clip instead.');
    else this.status('');
  }

  private status(text: string) { this.$<HTMLElement>('[data-status]').textContent = text; }

  private setBusy(on: boolean) {
    this.busy = on;
    this.querySelectorAll<HTMLButtonElement>('[data-run], [data-record]').forEach((b) => (b.disabled = on));
  }

  private call<T>(msg: object, transfer: Transferable[] = []): Promise<T> {
    return new Promise((resolve, reject) => {
      this.pending = { resolve, reject };
      this.worker!.postMessage(msg, transfer);
    });
  }

  private async ensureModel() {
    if (this.loaded) return;
    if (!this.worker) {
      this.worker = new Worker('/voice-lab/whistle-worker.js');
      this.worker.onmessage = (e: MessageEvent) => {
        const m = e.data;
        if (m.type === 'progress') {
          const mb = (n: number) => (n / 1_048_576).toFixed(1);
          this.status(m.total ? `Downloading Whistle… ${mb(m.got)} / ${mb(m.total)} MB` : `Downloading Whistle… ${mb(m.got)} MB`);
          return;
        }
        const p = this.pending; this.pending = null;
        if (m.type === 'error') p?.reject(new Error(m.message));
        else p?.resolve(m);
      };
      this.worker.onerror = () => { const p = this.pending; this.pending = null; p?.reject(new Error('The speech worker failed to start.')); };
    }
    this.status('Downloading Whistle…');
    const info = await this.call<{ downloadMs: number; loadMs: number }>({ type: 'load', modelUrl: this.dataset.modelUrl });
    this.loaded = true;
    this.$<HTMLElement>('[data-meters]').hidden = false;
    this.meter('download', `${(info.downloadMs / 1000).toFixed(1)} s`);
    this.meter('load', `${Math.round(info.loadMs)} ms`);
  }

  private meter(id: string, text: string) { const el = this.$<HTMLElement>(`[data-m="${id}"]`); if (el) el.textContent = text; }

  private async transcribeCurrent() {
    if (this.busy) return;
    this.setBusy(true);
    try {
      await this.ensureModel();
      this.status('Decoding audio…');
      const res = await fetch('/voice-lab/narration-071-opening.mp3');
      await this.transcribe(await toPcm(await res.arrayBuffer()), true);
    } catch (err) {
      this.status(`Couldn’t run Whistle: ${(err as Error).message}`);
    } finally {
      this.setBusy(false);
    }
  }

  private async transcribe(pcm: Float32Array, scored: boolean) {
    const audioSeconds = pcm.length / SAMPLE_RATE;
    this.status('Transcribing on this device…');
    const keywords = this.$<HTMLInputElement>('#vl-kw').value.trim();
    const out = await this.call<{ json: string; ms: number }>({ type: 'transcribe', pcm, keywords }, [pcm.buffer]);
    const result = parseWhistle(out.json);
    this.meter('run', `${Math.round(out.ms)} ms`);
    this.meter('rtf', `${(audioSeconds / (out.ms / 1000)).toFixed(1)}×`);
    this.renderWords(result.text, result.words ?? []);
    const score = this.$<HTMLElement>('[data-score]');
    if (scored) {
      const s = wordErrors(this.dataset.script ?? '', result.text);
      score.textContent = s.errors === 0 ? 'no word errors' : `${s.errors} of ${s.reference} words off`;
    } else score.textContent = '';
    this.status(`Done: ${audioSeconds.toFixed(1)} s of audio in ${Math.round(out.ms)} ms${keywords ? `, hint “${keywords}”` : ', no hint'}. Press play to follow along.`);
  }

  private renderWords(text: string, words: WhistleWord[]) {
    const host = this.$<HTMLElement>('[data-heard]');
    host.replaceChildren();
    this.words = words;
    this.spans = [];
    if (!words.length) { host.textContent = text || '(no speech found)'; return; }
    words.forEach((w, i) => {
      const span = document.createElement('span');
      span.className = w.probability < 0.6 ? 'w unsure' : 'w';
      span.textContent = w.word;
      span.title = `${w.start.toFixed(2)}–${w.end.toFixed(2)} s · confidence ${(w.probability * 100).toFixed(0)}%`;
      host.append(span);
      if (i < words.length - 1) host.append(' ');
      this.spans.push(span);
    });
  }

  private highlight(i: number) {
    this.spans.forEach((s, j) => s.classList.toggle('on', j === i));
  }

  private follow() {
    const audio = this.$<HTMLAudioElement>('[data-audio]');
    const tick = () => {
      this.highlight(wordAt(this.words, audio.currentTime));
      if (!audio.paused) this.raf = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(this.raf);
    tick();
  }

  private async startMic() {
    if (this.busy) return;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch {
      this.status('Microphone access was blocked. The narration clip still works.');
      return;
    }
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream);
    this.recorder = rec;
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = async () => {
      clearTimeout(this.micTimer);
      stream.getTracks().forEach((t) => t.stop());
      this.recorder = null;
      this.dataset.state = 'idle';
      this.$<HTMLButtonElement>('[data-stop]').hidden = true;
      const blob = new Blob(chunks, { type: rec.mimeType });
      if (this.micUrl) URL.revokeObjectURL(this.micUrl);
      this.micUrl = URL.createObjectURL(blob);
      this.syncSource();
      this.setBusy(true);
      try {
        await this.ensureModel();
        this.status('Decoding your clip…');
        await this.transcribe(await toPcm(await blob.arrayBuffer()), false);
      } catch (err) {
        this.status(`Couldn’t run Whistle: ${(err as Error).message}`);
      } finally {
        this.setBusy(false);
      }
    };
    rec.start();
    this.dataset.state = 'recording';
    this.$<HTMLButtonElement>('[data-record]').hidden = true;
    this.$<HTMLButtonElement>('[data-stop]').hidden = false;
    this.status('Recording… speak, then press Stop (15 s max). Whistle covers English and six other European languages; this demo asks for English.');
    this.micTimer = window.setTimeout(() => this.stopMic(), MIC_LIMIT_MS);
  }

  private stopMic() {
    if (this.recorder?.state === 'recording') this.recorder.stop();
  }
}

if (!customElements.get('voice-lab')) customElements.define('voice-lab', VoiceLab);

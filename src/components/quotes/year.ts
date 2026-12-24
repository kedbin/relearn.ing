import { dotAt, of100, score, type Dot } from './model';

const SWEEP = 1100; // ms for the whole year to pass

class QuoteYear extends HTMLElement {
  private abort?: AbortController;

  connectedCallback() {
    this.abort?.abort();
    const { signal } = (this.abort = new AbortController());
    const $ = <T extends Element = HTMLElement>(s: string) => this.querySelector<T>(s)!;
    const slider = $<HTMLInputElement>('[data-guess]'), go = $<HTMLButtonElement>('[data-go]'), say = $('[data-say]');
    const dots = [...$('[data-crowd]').children] as HTMLElement[];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0;

    const count = (n: Record<Dot, number | string>) => (['own', 'both', 'job'] as const).forEach((k) => { $(`[data-n=${k}]`).textContent = String(n[k]); });
    const ask = () => {
      const guess = +slider.value;
      this.dataset.state = 'guess';
      dots.forEach((d, i) => { d.dataset.is = i < guess ? 'own' : 'both'; delete d.dataset.guess; });
      count({ own: guess, both: '?', job: '?' });
      $('[data-guess-out]').textContent = String(guess);
      slider.setAttribute('aria-valuetext', `${guess} of 100`);
      say.textContent = 'Slide to fill in your guess.';
      go.textContent = 'Show me the year';
    };
    const finish = () => {
      this.dataset.state = 'done'; count(of100);
      say.textContent = `${score(+slider.value)} Another 27 were doing both, and 65 were back to just the job. That isn’t failing. Many weren’t trying to leave.`;
      go.textContent = 'Guess again';
    };
    const play = () => {
      const guess = +slider.value, began = performance.now();
      let shown = 0;
      this.dataset.state = 'run';
      say.textContent = 'Twelve months go by…';
      dots.forEach((d, i) => d.toggleAttribute('data-guess', i < guess));
      const tick = (now: number) => {
        const upTo = reduced.matches ? 100 : Math.min(100, Math.ceil(((now - began) / SWEEP) * 100));
        // The year passes from the last person to the first, so the few full-timers land at the end.
        for (; shown < upTo; shown++) { const i = 99 - shown; dots[i].dataset.is = dotAt(i); }
        if (shown < 100) raf = requestAnimationFrame(tick); else finish();
      };
      if (reduced.matches) tick(began); else raf = requestAnimationFrame(tick);
    };

    slider.addEventListener('input', () => { cancelAnimationFrame(raf); ask(); }, { signal });
    go.addEventListener('click', () => { if (this.dataset.state === 'done') ask(); else if (this.dataset.state === 'guess') play(); }, { signal });
    signal.addEventListener('abort', () => cancelAnimationFrame(raf));
    ask();
  }

  disconnectedCallback() { this.abort?.abort(); }
}

customElements.get('quote-year') || customElements.define('quote-year', QuoteYear);

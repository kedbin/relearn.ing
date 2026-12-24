import { BAR, seenAs, startLine, starts } from './model';

class QuoteStart extends HTMLElement {
  private abort?: AbortController;

  connectedCallback() {
    this.abort?.abort();
    const { signal } = (this.abort = new AbortController());
    let start = starts[2], shown = false;
    const chips = [...this.querySelectorAll<HTMLButtonElement>('[data-start]')], toggle = this.querySelector<HTMLButtonElement>('[data-shown]')!;
    const draw = () => {
      const seen = seenAs(start, shown);
      this.querySelectorAll<HTMLElement>('[data-judge]').forEach((row, i) => {
        const yes = seen[i] >= BAR;
        row.toggleAttribute('data-yes', yes);
        row.querySelector<HTMLElement>('[data-seen]')!.style.width = `${seen[i]}%`;
        row.querySelector('[data-answer]')!.textContent = yes ? 'Yes' : 'No';
      });
      this.querySelector('[data-line]')!.textContent = startLine(start.id, shown);
      chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.start === start.id)));
      toggle.setAttribute('aria-pressed', String(shown));
    };
    chips.forEach((c) => c.addEventListener('click', () => { start = starts.find((s) => s.id === c.dataset.start)!; draw(); }, { signal }));
    toggle.addEventListener('click', () => { shown = !shown; draw(); }, { signal });
    draw();
  }

  disconnectedCallback() { this.abort?.abort(); }
}

customElements.get('quote-start') || customElements.define('quote-start', QuoteStart);

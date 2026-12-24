import { decide, type Desk } from './model';

class QuoteDesk extends HTMLElement {
  private abort?: AbortController;

  connectedCallback() {
    this.abort?.abort();
    const { signal } = (this.abort = new AbortController());
    const desk: Desk = { boss: 'none', market: 'unknown', customer: 'none', cushion: 'none' };
    const buttons = [...this.querySelectorAll<HTMLButtonElement>('[data-key]')];
    const show = () => {
      const { call, title, why, also } = decide(desk);
      this.dataset.call = call;
      this.querySelector('[data-title]')!.textContent = title;
      this.querySelector('[data-why]')!.textContent = why;
      this.querySelector('[data-also]')!.replaceChildren(...also.map((text) => { const li = document.createElement('li'); li.textContent = text; return li; }));
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(desk[b.dataset.key as keyof Desk] === b.dataset.value)));
    };
    buttons.forEach((b) => b.addEventListener('click', () => { Object.assign(desk, { [b.dataset.key!]: b.dataset.value }); show(); }, { signal }));
    show();
  }

  disconnectedCallback() { this.abort?.abort(); }
}

customElements.get('quote-desk') || customElements.define('quote-desk', QuoteDesk);

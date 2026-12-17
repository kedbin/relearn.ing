import { decide, spell, presets, FIX_STEPS, SAVED_STEPS, LEFT_STEPS } from './model';

const MAX_DOTS = 60;

class KnifeRule extends HTMLElement {
  private abort?: AbortController;

  connectedCallback() {
    this.abort?.abort();
    const { signal } = (this.abort = new AbortController());
    const $ = <T extends Element = HTMLElement>(s: string) => this.querySelector<T>(s)!;
    const fix = $<HTMLInputElement>('[data-fix]'), saved = $<HTMLInputElement>('[data-saved]'), left = $<HTMLInputElement>('[data-left]');
    const chips = [...this.querySelectorAll<HTMLButtonElement>('[data-preset]')];
    this.dataset.ready = '';

    const show = (note = '') => {
      const f = FIX_STEPS[+fix.value], s = SAVED_STEPS[+saved.value], n = LEFT_STEPS[+left.value];
      const { call, paysOn, net } = decide(f, s, n);
      const times = n === 1 ? 'once more' : `${n} more times`;
      $('[data-fix-out]').textContent = spell(f); $('[data-saved-out]').textContent = spell(s); $('[data-left-out]').textContent = times;
      fix.setAttribute('aria-valuetext', spell(f)); saved.setAttribute('aria-valuetext', spell(s)); left.setAttribute('aria-valuetext', times);
      $('[data-word]').textContent = call === 'sharpen' ? 'Sharpen.' : call === 'just cut' ? 'Just cut.' : 'Toss-up.';
      this.dataset.call = call;
      $('[data-why]').textContent = call === 'toss-up' ? 'Too close to matter. Pick the one that makes the work nicer.'
        : net > 0 ? `It pays for itself by repetition ${paysOn} of ${n}. You end up ${spell(net)} ahead.`
        : n === 1 ? `There’s one left. Fixing it first costs you an extra ${spell(net)}.`
        : `It would need ${paysOn.toLocaleString('en')} repetitions to pay back, and you have ${n}. You’d lose ${spell(net)}.`;
      $('[data-note]').textContent = note;
      // Each dot is a repetition (or an equal share of them): hollow while it repays the fix, filled once it's free.
      const dots = Math.min(MAX_DOTS, n), each = n / dots;
      $('[data-dots]').replaceChildren(...Array.from({ length: dots }, (_, i) => {
        const d = document.createElement('i'); d.toggleAttribute('data-free', (i + 1) * each > paysOn); return d;
      }));
    };
    const pick = (id: string) => {
      const p = presets.find((x) => x.id === id)!;
      fix.value = String(FIX_STEPS.indexOf(p.fix)); saved.value = String(SAVED_STEPS.indexOf(p.saved)); left.value = String(LEFT_STEPS.indexOf(p.left));
      chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.preset === id)));
      show(p.note);
    };
    chips.forEach((c) => c.addEventListener('click', () => pick(c.dataset.preset!), { signal }));
    [fix, saved, left].forEach((r) => r.addEventListener('input', () => { chips.forEach((c) => c.setAttribute('aria-pressed', 'false')); show(); }, { signal }));
    pick(presets[0].id);
  }

  disconnectedCallback() { this.abort?.abort(); }
}

customElements.get('knife-rule') || customElements.define('knife-rule', KnifeRule);

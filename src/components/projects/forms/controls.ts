import { choose, edit, keys, options } from './checks';

class FormCheck extends HTMLElement {
  private timer?: number;
  private confirmed = false;
  private stage = 0;
  private location = 'Toronto';
  private tracked = 'Toronto';
  private reduced = matchMedia('(prefers-reduced-motion:reduce)');

  connectedCallback() {
    this.querySelector('.actions')!.removeAttribute('hidden');
    this.querySelector('[data-static]')?.setAttribute('hidden', '');
    this.addEventListener('click', this.onClick);
    const field = this.querySelector('input');
    if (field && !Object.hasOwn(field, 'value')) {
      // Simulate a framework tracker; a direct assignment updates it too.
      const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!;
      Object.defineProperty(field, 'value', {
        get: native.get,
        set: value => {
          this.tracked = value;
          native.set!.call(field, value);
        },
      });
      field.addEventListener('input', () => {
        if (this.tracked !== field.value) this.location = this.tracked = field.value;
      });
    }
    this.reset();
  }
  disconnectedCallback() {
    clearTimeout(this.timer);
    this.removeEventListener('click', this.onClick);
  }
  private reset() {
    clearTimeout(this.timer);
    this.location = 'Toronto';
    this.stage = 0;
    this.confirmed = false;
    this.render();
  }
  private onClick = (e: Event) => {
    const target = e.target;
    if (!(target instanceof HTMLButtonElement)) return;
    if (target.hasAttribute('data-reset')) return this.reset();
    this.stage = Number(target.dataset.route || this.stage + 1);
    if (this.id !== 'write') return this.render();
    const field = this.querySelector('input')!;
    const settled = async () => {
      this.render(true);
      if (!this.reduced.matches)
        await new Promise<void>(resolve => { this.timer = window.setTimeout(resolve, 500); });
      field.value = this.location;
    };
    const expected = 'Remote — Canada';
    if (this.stage === 1) {
      field.focus();
      field.value = expected;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.blur();
      void settled().then(() => this.render());
    } else {
      void edit(field, expected, settled).then(() => this.render());
    }

  };
  private render(pending = false) {
    const q = (s: string) => this.querySelector<HTMLElement>(s)!;
    const button = this.querySelector('button')!;
    const status = q('[role=status]');
    const n = this.stage;
    if (this.id === 'write') {
      const field = this.querySelector('input')!;
      if (!n) field.value = this.location;
      if (pending || !n) q('[data-left]').textContent = field.value;
      q('[data-sent]').textContent = ['Before the edit', 'Direct assignment', 'Native setter'][n];
      status.textContent = pending ? 'Validating…' : !n ? 'Current value'
        : field.value === 'Remote — Canada' ? 'Verified after blur.' : 'Reverted on blur. Stop.';
      button.textContent = n ? 'Use native setter' : 'Try direct .value =';
      button.disabled = pending || n === 2;
    } else if (this.id === 'tape') {
      this.querySelectorAll<HTMLElement>('.grouping').forEach((group, i) => {
        group.dataset.current = String(i === n);
        group.querySelector('.desc')!.textContent =
          i > n ? (i === n + 1 ? 'next' : '') : ['sent', 'sent', 'half a key', 'all zeros'][i];
      });
      status.textContent = [
        'Four bytes make one key.',
        '16,384 bytes used. Only two left.',
        '16,384 → 16,388 skips the refill at 16,386.',
        '1006 · Firefox disconnects mid-application.',
      ][n];
      button.disabled = n === keys.length - 1;
    } else if (this.id === 'labels') {
      const { labels, probabilities } = options[n === 2 ? 1 : 0];
      const pick = String(probabilities.indexOf(Math.max(...probabilities)));
      const selected = n
        ? choose(labels, pick, Object.fromEntries(probabilities.map((p, i) => [i, p / 100])))
        : -1;
      this.querySelectorAll('[data-name]').forEach((el, i) => (el.textContent = labels[i % 3]));
      this.querySelectorAll<HTMLElement>('.vote').forEach((el, i) => {
        el.dataset.current = String(selected === i);
        el.querySelector('i')!.style.width = (n ? probabilities[i] : 0) + '%';
        el.querySelector('[data-p]')!.textContent = n ? probabilities[i] + '%' : '—';
      });
      status.textContent = !n
        ? 'Which field should change?'
        : selected < 0
          ? 'Stop · Two Location fields. Ask a person.'
          : '~100 ms · Index ' + selected + '. Code checks the live field.';
      button.textContent = n ? 'Make the labels ambiguous' : 'Rank the labels';
      button.disabled = n === 2;
    } else {
      const match = q('[data-match]');
      q('[data-subject]').textContent = [
        'Application received — QA Engineer (Northstar)',
        'Application received — QA Engineer (Northstar)',
        'Your sign-in code for Beacon',
        'Verify your email for Beacon',
      ][n];
      q('[data-kind]').textContent = ['Awaiting classification', 'Jev · 97% receipt', 'Security code', 'Verification link'][n];
      this.confirmed ||= n === 1;
      match.textContent = this.confirmed ? 'Confirmed' : 'Waiting';
      match.parentElement!.dataset.current = String(this.confirmed);
      status.textContent = [
        'Which application can you confirm?',
        'Only Northstar matches. Don’t resubmit to Beacon.',
        'Human action · Enter the code yourself. No receipt.',
        'Human action · Check the sender and link. No receipt.',
      ][n];
      button.dataset.route = '1';
      button.disabled = n === 1;
    }
  }
}
customElements.define('form-check', FormCheck);

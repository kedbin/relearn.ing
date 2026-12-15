import { classify, decisive, verdicts, domains, type Answer } from './data';

const $ = <T extends Element = HTMLElement>(root: ParentNode, sel: string) => root.querySelector<T>(sel)!;
const $$ = <T extends Element = HTMLButtonElement>(root: ParentNode, sel: string) => [...root.querySelectorAll<T>(sel)];
const press = (buttons: HTMLButtonElement[], on: (b: HTMLButtonElement) => boolean) =>
  buttons.forEach((b) => b.setAttribute('aria-pressed', String(on(b))));

class LoopSort extends HTMLElement {
  private domain = domains[0];
  private preset = -1;
  private answers: Answer[] = [null, null, null];

  connectedCallback() {
    $$(this, '[data-domain]').forEach((b) => (b.onclick = () => this.pickDomain(b.dataset.domain!)));
    $$(this, '[data-preset]').forEach((b) => (b.onclick = () => {
      this.preset = Number(b.dataset.preset);
      this.answers = [...this.domain.presets[this.preset].answers];
      $<HTMLInputElement>(this, '[data-own]').value = '';
      this.render();
    }));
    $$(this, '[data-q]').forEach((row, i) =>
      $$(row, '[data-a]').forEach((b) => (b.onclick = () => {
        const v = b.dataset.a === 'yes';
        this.answers[i] = this.answers[i] === v ? null : v;
        this.render();
      })));
    $<HTMLInputElement>(this, '[data-own]').oninput = () => {
      if (this.preset >= 0) { this.preset = -1; this.answers = [null, null, null]; }
      this.render();
    };
  }

  private pickDomain(id: string) {
    this.domain = domains.find((d) => d.id === id)!;
    press($$(this, '[data-domain]'), (b) => b.dataset.domain === id);
    $$(this, '[data-preset]').forEach((b, i) => (b.textContent = this.domain.presets[i].label));
    this.preset = -1;
    this.answers = [null, null, null];
    this.render();
  }

  private render() {
    press($$(this, '[data-preset]'), (b) => Number(b.dataset.preset) === this.preset);
    const path = decisive(this.answers);
    $$<HTMLElement>(this, '[data-q]').forEach((row, i) => {
      press($$(row, '[data-a]'), (b) => this.answers[i] !== null && (b.dataset.a === 'yes') === this.answers[i]);
      row.toggleAttribute('data-decisive', path.includes(i));
      row.toggleAttribute('data-moot', path.length > 0 && !path.includes(i));
    });
    const kind = classify(this.answers);
    $(this, '[data-verdict]').dataset.kindName = kind ?? '';
    const own = $<HTMLInputElement>(this, '[data-own]').value.trim();
    const preset = this.preset >= 0 ? this.domain.presets[this.preset] : undefined;
    $(this, '[data-kind]').textContent = kind ? verdicts[kind].name : '—';
    $(this, '[data-rule]').textContent = kind
      ? verdicts[kind].rule
      : own ? `Answer the questions for “${own}”.` : 'Pick an example above, or answer for a loop of your own.';
    const changed = preset && preset.answers.some((a, i) => a !== this.answers[i]);
    $(this, '[data-move]').textContent = !kind
      ? ''
      : preset && !changed ? `Try: ${preset.move}`
      : `Decided by ${path.map((q) => `Q${q + 1} (${this.answers[q] ? 'yes' : 'no'})`).join(', ')}.`;
  }
}

customElements.get('loop-sort') || customElements.define('loop-sort', LoopSort);

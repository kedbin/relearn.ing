/** Entry 076 figure 02: switch the lens on Williams's nine rules. The markup is server-rendered; this only sets the lens. */
class LoopRules extends HTMLElement {
  private abort?: AbortController;
  connectedCallback() {
    this.abort?.abort();
    const { signal } = (this.abort = new AbortController());
    const chips = [...this.querySelectorAll<HTMLButtonElement>('[data-lens]')];
    chips.forEach((b) => b.addEventListener('click', () => {
      this.dataset.show = b.dataset.lens;
      chips.forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
    }, { signal }));
  }
  disconnectedCallback() { this.abort?.abort(); }
}
customElements.get('loop-rules') || customElements.define('loop-rules', LoopRules);

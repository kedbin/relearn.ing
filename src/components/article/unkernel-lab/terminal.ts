import type { WTerm } from '@wterm/dom';
import type { KernelHandle } from 'unkernel/web';
import { basePromptDetector, guestOptions } from './session';

const bootTimeLimit = 45_000;
const idleTimeLimit = 5 * 60_000;
const outputLimit = 64 * 1024;

class UnkernelLab extends HTMLElement {
  private lifetime?: AbortController;
  private session?: AbortController;
  private vm?: KernelHandle;
  private terminal?: WTerm;
  private idleTimer?: number;

  connectedCallback() {
    if (this.lifetime) return;
    this.lifetime = new AbortController();
    const { signal } = this.lifetime;
    this.querySelector<HTMLButtonElement>('[data-boot]')!.hidden = false;
    this.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!button) return;
      if (button.hasAttribute('data-boot')) void this.boot();
      if (button.hasAttribute('data-stop')) {
        this.stop('Stopped. The guest’s files are gone.');
        this.querySelector<HTMLButtonElement>('[data-boot]')?.focus();
      }
      if (button.dataset.command && this.dataset.state === 'ready') {
        this.send(button.dataset.command === 'interrupt' ? '\x03' : button.dataset.command + '\r');
        this.terminal?.focus();
      }
    }, { signal });
    // WTerm supports OSC 8 links; don't let guest output open a browser page.
    for (const type of ['click', 'auxclick', 'contextmenu']) {
      this.addEventListener(type, (event) => {
        if ((event.target as HTMLElement).closest('[data-terminal] a')) event.preventDefault();
      }, { capture: true, signal });
    }
    document.addEventListener('astro:before-swap', () => this.stop(), { signal });
    window.addEventListener('pagehide', () => this.stop(), { signal });
  }

  disconnectedCallback() {
    this.stop();
    this.lifetime?.abort();
    this.lifetime = undefined;
  }

  private update(state: string, message: string) {
    this.dataset.state = state;
    this.querySelector('[data-status]')!.textContent = message;
    const active = state === 'booting' || state === 'ready';
    this.querySelector<HTMLButtonElement>('[data-boot]')!.disabled = active;
    this.querySelector<HTMLButtonElement>('[data-stop]')!.hidden = !active;
    this.querySelector<HTMLElement>('[data-commands]')!.hidden = state !== 'ready';
    this.querySelector('[data-stage]')?.setAttribute('aria-busy', String(state === 'booting'));
  }

  private stop(message = 'Ready to boot.') {
    this.session?.abort();
    this.session = undefined;
    clearTimeout(this.idleTimer);
    const vm = this.vm;
    this.vm = undefined;
    if (vm) void vm.stop().catch(() => {});
    const host = this.querySelector<HTMLElement>('[data-terminal]');
    this.terminal?.destroy();
    this.terminal = undefined;
    host?.replaceChildren();
    if (host) host.hidden = true;
    const poster = this.querySelector<HTMLElement>('[data-poster]');
    if (poster) poster.hidden = false;
    this.update('idle', message);
  }

  private send(data: string | Uint8Array) {
    if (this.dataset.state !== 'ready' || !this.vm) return;
    this.vm.write(data);
    clearTimeout(this.idleTimer);
    this.idleTimer = window.setTimeout(() => this.stop('Stopped after five minutes without input.'), idleTimeLimit);
  }

  private async boot() {
    if (this.session) return;
    const wasm = WebAssembly as typeof WebAssembly & { Suspending?: unknown; promising?: unknown };
    if (typeof wasm.Suspending !== 'function' || typeof wasm.promising !== 'function') {
      this.update('idle', 'This browser lacks WebAssembly JSPI. Try a newer browser or use the diagram as a guide.');
      return;
    }

    const session = this.session = new AbortController();
    const { signal } = session;
    const startedAt = performance.now();
    this.update('booting', 'Loading the terminal and Linux runtime…');
    const detectPrompt = basePromptDetector();
    let promptSeen = false;
    let frame = 0;
    let queued: Uint8Array[] = [];
    let total = 0;

    const bootTimer = window.setTimeout(() => this.stop('Linux did not reach the shell in time. Try booting again.'), bootTimeLimit);
    signal.addEventListener('abort', () => {
      clearTimeout(bootTimer);
      cancelAnimationFrame(frame);
      queued = [];
    }, { once: true });

    const ready = () => {
      if (signal.aborted || !this.vm || !promptSeen || this.dataset.state !== 'booting') return;
      clearTimeout(bootTimer);
      this.update('ready', `Shell ready in ${((performance.now() - startedAt) / 1000).toFixed(2)} s on this device.`);
      this.idleTimer = window.setTimeout(() => this.stop('Stopped after five minutes without input.'), idleTimeLimit);
    };
    const output = (bytes: Uint8Array) => {
      if (signal.aborted) return;
      if (this.dataset.state === 'booting') {
        promptSeen ||= detectPrompt(bytes);
        ready();
      }
      total += bytes.length;
      if (total > outputLimit) {
        this.stop('Stopped because the guest produced too much output at once.');
        return;
      }
      queued.push(bytes);
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0;
        const batch = new Uint8Array(total);
        let offset = 0;
        for (const chunk of queued) {
          batch.set(chunk, offset);
          offset += chunk.length;
        }
        queued = [];
        total = 0;
        this.terminal?.write(batch);
      });
    };

    try {
      const [{ createKernel, checkSupport }, { WTerm }] = await Promise.all([
        import('unkernel/web'),
        import('@wterm/dom'),
      ]);
      signal.throwIfAborted();
      const support = await checkSupport();
      signal.throwIfAborted();
      if (!support.ok) {
        this.stop('This browser is missing a feature needed to boot Linux. Try a newer browser.');
        return;
      }
      const host = this.querySelector<HTMLElement>('[data-terminal]')!;
      this.querySelector<HTMLElement>('[data-poster]')!.hidden = true;
      host.hidden = false;
      const surface = document.createElement('div');
      surface.setAttribute('aria-label', 'Linux terminal');
      host.replaceChildren(surface);
      const terminal = new WTerm(surface, {
        scrollbackLines: 400,
        cursorBlink: false,
        webmcp: false,
        announceOutput: true,
        onData: (data) => this.send(data),
        onBinary: (data) => this.send(data),
        onResize: (cols, rows) => this.vm?.resize(cols, rows),
      });
      try {
        await terminal.init();
        signal.throwIfAborted();
      } catch (error) {
        terminal.destroy();
        throw error;
      }
      this.terminal = terminal;
      this.update('booting', 'Downloading and booting Linux…');

      // As on unkernel.dev, connect WTerm straight to the kernel console.
      // No distro, network, mounted files, disks, host commands, or devices.
      const vm = await createKernel({
        ...guestOptions,
        consoleSize: { cols: terminal.cols, rows: terminal.rows },
        onOutput: output,
        signal,
      });
      if (signal.aborted) {
        await vm.stop();
        return;
      }
      this.vm = vm;
      vm.resize(terminal.cols, terminal.rows);
      ready();
      void vm.exited.then(() => {
        if (!signal.aborted) this.stop('Linux exited. Boot again for a fresh session.');
      });
    } catch (error) {
      if (!signal.aborted) {
        console.warn('Unkernel lab could not boot', error);
        this.stop('Could not boot Linux in this browser. Try again or open the official demo.');
      }
    }
  }
}

if (!customElements.get('unkernel-lab')) customElements.define('unkernel-lab', UnkernelLab);

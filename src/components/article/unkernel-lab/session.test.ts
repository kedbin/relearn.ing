import { describe, expect, it } from 'vitest';
import { basePromptDetector, guestOptions } from './session';

describe('Unkernel guest session', () => {
  it('boots one worker CPU without requesting network, host resources or persistence', () => {
    expect(guestOptions).toEqual({ worker: true, cpus: 1, memoryMiB: 128 });
  });

  it('waits for the ANSI-colored BusyBox prompt across console messages', () => {
    const detector = basePromptDetector();
    const encode = (text: string) => new TextEncoder().encode(text);
    expect(detector(encode('Run /init\r\nunkernel base shell\r\n\x1b[33'))).toBe(false);
    expect(detector(encode('mbase\x1b[0m ~ #'))).toBe(false);
    expect(detector(encode(' '))).toBe(true);
  });
});

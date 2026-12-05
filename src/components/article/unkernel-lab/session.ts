import type { CreateKernelOptions } from 'unkernel/web';

// The SDK leaves optional host connections off unless requested.
export const guestOptions = Object.freeze({
  worker: true,
  cpus: 1,
  memoryMiB: 128,
} satisfies CreateKernelOptions & { worker: true });

/** Detect the pinned BusyBox login prompt even when bytes span messages. */
export function basePromptDetector() {
  const decoder = new TextDecoder();
  let tail = '';
  return (bytes: Uint8Array) => {
    tail = (tail + decoder.decode(bytes, { stream: true })).slice(-500);
    return /(?:^|[\r\n])base [^\r\n]* # /.test(tail.replace(/\x1b\[[\d;]*m/g, ''));
  };
}

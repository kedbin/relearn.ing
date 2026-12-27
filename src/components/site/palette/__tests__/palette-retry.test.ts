import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EntryLite } from '../../../../lib/content';

// Behavioral tests for the search palette's index loading. The module keeps its state at
// module scope, so each test re-imports it fresh (vi.resetModules) and stubs fetch.
// jsdom supplies the DOM; scrollIntoView is stubbed because jsdom does not implement it.

const entries: EntryLite[] = [
  { id: 'entry-080', no: '080', title: 'What’s the Hour For?', summary: 'Time saved', date: '2026-12-24', domain: 'Engineering', topic: 'AI Engineering', minutes: 3, audio: true, video: true },
  { id: 'entry-079', no: '079', title: 'You Don’t Get the Average', summary: 'Six experiments', date: '2026-12-20', domain: 'Work', topic: 'Career', minutes: 5, audio: false, video: false },
];

const okIndex = () => ({ ok: true, status: 200, json: () => Promise.resolve(entries) }) as unknown as Response;

async function flush() {
  for (let i = 0; i < 20; i++) await Promise.resolve();
}

function listText(): string {
  return document.querySelector('[data-palette] ul')?.textContent ?? '';
}

function rowCount(): number {
  return document.querySelectorAll('[data-palette] a[data-i]').length;
}

beforeEach(() => {
  vi.resetModules();
  document.body.innerHTML = '';
  document.head.innerHTML = '';
  Element.prototype.scrollIntoView = vi.fn();
});

describe('search palette index loading', () => {
  it('a failed fetch shows an honest message, not "0 entries", and the next open retries', async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error('network down')).mockResolvedValueOnce(okIndex());
    vi.stubGlobal('fetch', fetchMock);
    const palette = await import('../palette');

    palette.openPalette();
    await flush();
    expect(listText()).toContain('Couldn’t load the index');
    expect(listText()).not.toContain('0 entries');
    expect(rowCount()).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    palette.close();
    palette.openPalette();
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(rowCount()).toBeGreaterThan(0);
    expect(listText()).toContain('What’s the Hour For?');
    palette.close();
  });

  it('an HTTP error status is a failure too, and recovers the same way', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503, json: () => Promise.resolve([]) } as unknown as Response)
      .mockResolvedValueOnce(okIndex());
    vi.stubGlobal('fetch', fetchMock);
    const palette = await import('../palette');

    palette.openPalette();
    await flush();
    expect(listText()).toContain('Couldn’t load the index');

    palette.close();
    palette.openPalette();
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(rowCount()).toBeGreaterThan(0);
    palette.close();
  });

  it('a successful first load still works and does not refetch on reopen', async () => {
    const fetchMock = vi.fn().mockResolvedValue(okIndex());
    vi.stubGlobal('fetch', fetchMock);
    const palette = await import('../palette');

    palette.openPalette();
    await flush();
    expect(rowCount()).toBeGreaterThan(0);

    palette.close();
    palette.openPalette();
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(rowCount()).toBeGreaterThan(0);
    palette.close();
  });

  it('a 200 response whose JSON is not an array is treated as a failure and retried', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ unexpected: true }) } as unknown as Response)
      .mockResolvedValueOnce(okIndex());
    vi.stubGlobal('fetch', fetchMock);
    const palette = await import('../palette');

    palette.openPalette();
    await flush();
    expect(listText()).toContain('Couldn’t load the index');
    expect(rowCount()).toBe(0);

    palette.close();
    palette.openPalette();
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(rowCount()).toBeGreaterThan(0);
    palette.close();
  });
});

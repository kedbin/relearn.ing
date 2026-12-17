import { expect, test } from 'vitest';
import { choose, edit, keys } from './checks';

test('an own value tracker misses the direct write; the native setter survives blur and render', async () => {
  const el = document.createElement('input');
  document.body.append(el);
  const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!;
  let state = 'Toronto';
  let tracked = state;
  el.value = state;
  // A controlled field tracks programmatic assignments separately from application state.
  Object.defineProperty(el, 'value', {
    get: native.get,
    set(value: string) {
      tracked = value;
      native.set!.call(el, value);
    },
  });
  const events: string[] = [];
  for (const type of ['input', 'change', 'blur']) {
    el.addEventListener(type, () => {
      events.push(type);
      if (type === 'input' && tracked !== el.value) state = tracked = el.value;
    });
  }
  async function render() {
    await Promise.resolve();
    el.value = state;
  }
  try {
    el.focus();
    el.value = 'Remote — Canada';
    for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true }));
    expect(el.value).toBe('Remote — Canada');
    el.blur();
    await render();
    expect(el.value).toBe('Toronto');
    events.length = 0;
    expect(await edit(el, 'Remote — Canada', render)).toBe(true);
    expect(events).toEqual(['input', 'change', 'blur']);
    expect(state).toBe('Remote — Canada');
    expect(await edit(el, 'Remote — Canada', async () => el.remove())).toBe(false);
  } finally {
    el.remove();
  }
});

test('choice follows the index, not a fixed position, and rejects ambiguity', () => {
  expect(choose(['Preferred work location', 'Current city'], '0', { 0: 0.94, 1: 0.06 })).toBe(0);
  expect(choose(['Current city', 'Preferred work location'], '1', { 0: 0.06, 1: 0.94 })).toBe(1);
  expect(choose(['Preferred work location', 'Preferred work location'], '1', { 0: 0.06, 1: 0.94 })).toBe(-1);
  expect(choose(['Current city', 'Preferred work location'], '1', { 0: 0.48, 1: 0.52 })).toBe(-1);
});

test('the last two real bytes are in the middle of message 4097', () => {
  expect(keys.join(' ').split(' ').slice(8)).toEqual(['ce', '18', ...Array(6).fill('00')]);
});

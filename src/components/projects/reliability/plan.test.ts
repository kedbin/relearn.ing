import { expect, test } from 'vitest';
import { months, progress } from './plan';

const ids = months.flatMap(m => m.tasks.map(([id]) => id));
test('each task has a stable, unique storage key', () => {
  expect(new Set(ids).size).toBe(ids.length);
});
test('resume at the first gap, ignoring retired, duplicate or malformed data', () => {
  expect(progress(ids, ['rule', 'rule', 'old', 'fixtures'])).toEqual({
    done: ['rule', 'fixtures'], next: 'variants',
  });
  expect(progress(ids, {})).toEqual({ done: [], next: 'rule' });
  expect(progress(ids, ids).next).toBeUndefined();
});

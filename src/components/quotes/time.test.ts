import { expect, it } from 'vitest';
import { compareTime } from './time';
it('breaks even when pay and committed time grow equally', () => {
  expect(compareTime(10, 30, 4)).toMatchObject({extra:4, current:30, next:30, threshold:10, diff:0});
  expect(compareTime(10, 30, 5).diff).toBe(-2.2);
  expect(compareTime(10, 0, 5).diff).toBe(10);
  expect(compareTime(0, 90, 0).diff).toBe(0);
});

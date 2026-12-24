/** Gross weekly pay divided by hours committed; base case has no commute. */
export function compareTime(raise: number, commute: number, days: number) {
  const baseHours = 40;
  const extra = commute * 2 * days / 60;
  const current = 1200 / baseHours;
  const next = 1200 * (1 + raise / 100) / (baseHours + extra);
  const threshold = 100 * extra / baseHours;
  const diff = Math.round((next / current - 1) * 1000) / 10;
  return { extra, current, next, threshold, diff };
}

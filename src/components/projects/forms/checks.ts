export const keys = ['cd 26 41 96', '74 80 98 e6', 'ce 18 00 00', '00 00 00 00'];

export const options = [
  { labels: ['Current city', 'Preferred work location', 'Authorized in Canada'], probabilities: [4, 94, 2] },
  { labels: ['Location', 'Location', 'Authorized in Canada'], probabilities: [48, 50, 2] },
];

export async function edit(el: HTMLInputElement, expected: string, settled: () => Promise<void>) {
  el.focus();
  const { set } = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!;
  set!.call(el, expected);
  for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true }));
  el.blur();
  await settled();
  return el.isConnected && el.value === expected;
}

export function choose(labels: string[], choice: string, p: Record<string, number>) {
  const i = labels.findIndex((_, index) => String(index) === choice);
  if (i < 0 || labels.filter((label) => label === labels[i]).length !== 1) return -1;
  const runnerUp = Math.max(...labels.map((_, j) => (j === i ? 0 : p[j])));
  return p[i] >= 0.8 && p[i] - runnerUp >= 0.2 && labels[i] === 'Preferred work location' ? i : -1;
}

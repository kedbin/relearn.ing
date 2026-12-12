// Numeric checks against the actual published samples, not a separate toy signal.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import traces from './peaks.json';

function samples(name: string) {
  const file = readFileSync(join(process.cwd(), 'public/representations', name + '.wav'));
  const header = file.indexOf('fmt ');
  expect(file.readUInt16LE(header + 8)).toBe(1); // PCM
  expect(file.readUInt16LE(header + 10)).toBe(1);
  expect(file.readUInt32LE(header + 12)).toBe(22050);
  expect(file.readUInt16LE(header + 22)).toBe(16);
  const offset = file.indexOf('data') + 8;
  return Array.from({ length: file.readUInt32LE(offset - 4) / 2 }, (_, i) => file.readInt16LE(offset + 2 * i));
}

const energy = (data: number[]) => data.reduce((sum, value) => sum + value * value, 0);

describe('entry 074 audio plates', () => {
  const full = samples('full');
  it.each([['2400', 85.4], ['600', 65.4]] as const)('checks energy and cutoff for %s Hz', (name, retained) => {
    const data = samples(name);
    expect(data.length).toBe(37926);
    expect(data.length).toBe(full.length);
    expect(100 * energy(data) / energy(full)).toBeCloseTo(retained, 1);
    // Probe actual DFT bins on both sides. Rounding samples introduces < 0.5 error.
    for (const hz of [180, 320, 850, 1750, 3050, 5100]) {
      const k = Math.round(hz * full.length / 22050);
      let real = 0, imaginary = 0;
      for (let i = 0; i < data.length; i++) {
        const angle = 2 * Math.PI * i * k / data.length;
        const diff = data[i] - (hz < Number(name) ? full[i] : 0);
        real += diff * Math.cos(angle);
        imaginary += diff * Math.sin(angle);
      }
      expect(Math.hypot(real, imaginary) / data.length).toBeLessThan(.5);
    }
  });
  it.each(Object.entries(traces))('matches the time and envelope of %s', (name, trace) => {
    const data = samples(name);
    expect(data.length / 22050).toBeCloseTo(trace.seconds, 2);
    const peak = data.reduce((n, x) => Math.max(n, Math.abs(x)), 0);
    let start = 0;
    expect(trace.peaks.length).toBe(110);
    for (const [i, level] of trace.peaks.entries()) {
      const end = start + Math.floor(data.length / 110) + Number(i < data.length % 110);
      const height = Math.max(...data.slice(start, end).map(Math.abs));
      expect(Math.abs(level - 30 * height / peak)).toBeLessThanOrEqual(.5);
      start = end;
    }
  });
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Source-level guard for the rendered markup: .astro compilation itself is
// covered by `astro build`, this locks the accessibility contract of the player.
const source = readFileSync(join(process.cwd(), 'src/components/article/AudioPlayer.astro'), 'utf8');

function wrapperClasses(): string {
  const match = source.match(/<div class="([^"]*\bgroup\b[^"]*)">[\s\S]*?data-seek/);
  expect(match, 'seek wrapper div not found').not.toBeNull();
  return match![1];
}

describe('audio player seek target', () => {
  it('is at least 40px tall for touch (AGENTS.md tap-target minimum)', () => {
    const classes = wrapperClasses();
    const scaled = classes.match(/\bh-(\d+)\b/);
    const arbitrary = classes.match(/\bh-\[(\d+(?:\.\d+)?)px\]/);
    const px = arbitrary ? Number(arbitrary[1]) : scaled ? Number(scaled[1]) * 4 : 0;
    expect(px, `seek wrapper height classes: ${classes}`).toBeGreaterThanOrEqual(40);
  });

  it('lets the range input cover the whole wrapper, not just the drawn line', () => {
    const input = source.match(/<input[\s\S]*?data-seek[\s\S]*?class="([^"]*)"/);
    expect(input, 'seek input not found').not.toBeNull();
    for (const token of ['absolute', 'inset-0', 'h-full', 'w-full']) {
      expect(input![1]).toContain(token);
    }
  });
});

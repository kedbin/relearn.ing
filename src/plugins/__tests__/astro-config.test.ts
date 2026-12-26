// @vitest-environment node
import { describe, expect, it } from 'vitest';
import config from '../../../astro.config.mjs';
import { rehypeContentImages } from '../rehype-content-images';

// Fails if the rehypePlugins line is dropped from astro.config.mjs, which the plugin's
// unit tests alone would not catch.
describe('astro.config.mjs', () => {
  it('wires rehypeContentImages into the markdown rehype pipeline', () => {
    const markdown = (config as { markdown?: { rehypePlugins?: unknown[] } }).markdown;
    expect(markdown?.rehypePlugins ?? []).toContain(rehypeContentImages);
  });
});

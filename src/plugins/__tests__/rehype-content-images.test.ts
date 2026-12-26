import { describe, expect, it } from 'vitest';
import { rehypeContentImages } from '../rehype-content-images';

// Minimal HAST fixtures: the plugin walks the tree and only touches <img> elements.
function img(properties: Record<string, unknown>) {
  return { type: 'element', tagName: 'img', properties, children: [] };
}

function tree(...children: unknown[]) {
  return { type: 'root', children: [{ type: 'element', tagName: 'div', properties: {}, children }] };
}

type Out = { properties: Record<string, unknown>; children: Out[] };

function transform(node: unknown) {
  rehypeContentImages()(node as never);
  return node as Out;
}

describe('rehypeContentImages', () => {
  it('adds lazy loading and async decoding to a content image that has neither', () => {
    const out = transform(tree(img({ src: '/a.png', alt: 'A' })));
    const props = out.children[0].children[0].properties;
    expect(props.loading).toBe('lazy');
    expect(props.decoding).toBe('async');
  });

  it('preserves an explicit eager/sync choice made in raw HTML', () => {
    const out = transform(tree(img({ src: '/hero.png', alt: '', loading: 'eager', decoding: 'sync' })));
    const props = out.children[0].children[0].properties;
    expect(props.loading).toBe('eager');
    expect(props.decoding).toBe('sync');
  });

  it('fills in only the missing hint when one is already set', () => {
    const out = transform(tree(img({ src: '/a.png', alt: 'A', loading: 'eager' })));
    const props = out.children[0].children[0].properties;
    expect(props.loading).toBe('eager');
    expect(props.decoding).toBe('async');
  });

  it('replaces an empty hint from raw HTML, which browsers would ignore', () => {
    const out = transform(tree(img({ src: '/a.png', alt: 'A', loading: '', decoding: '' })));
    const props = out.children[0].children[0].properties;
    expect(props.loading).toBe('lazy');
    expect(props.decoding).toBe('async');
  });

  it('reaches images nested deep in the tree and leaves other elements alone', () => {
    const paragraph = { type: 'element', tagName: 'p', properties: {}, children: [img({ src: '/b.png', alt: 'B' })] };
    const out = transform(tree(paragraph));
    const deep = out.children[0].children[0].children[0];
    expect(deep.properties.loading).toBe('lazy');
    expect(deep.properties.decoding).toBe('async');
    expect(out.children[0].properties).toEqual({});
  });
});

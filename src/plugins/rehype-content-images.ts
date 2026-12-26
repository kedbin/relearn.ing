// Rehype plugin for markdown-rendered content (journal entries, project case studies).
// Component images set their own loading/decoding hints; images that come out of markdown
// used to ship with none, so the browser fetched them at full priority during parse.
// This gives every content image a lazy/async default while preserving an explicit
// choice made in raw HTML (loading="eager" above the fold stays eager).

interface HastNode {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

function walk(node: HastNode, visit: (node: HastNode) => void) {
  visit(node);
  for (const child of node.children ?? []) walk(child, visit);
}

export function rehypeContentImages() {
  return (tree: HastNode) => {
    walk(tree, (node) => {
      if (node.type !== 'element' || node.tagName !== 'img') return;
      const properties = (node.properties ??= {});
      // Raw HTML in markdown can carry an empty or valueless hint (loading=""), which
      // browsers ignore and fetch eagerly; treat anything that is not a non-empty
      // string as unset and apply the default.
      if (typeof properties.loading !== 'string' || properties.loading === '') properties.loading = 'lazy';
      if (typeof properties.decoding !== 'string' || properties.decoding === '') properties.decoding = 'async';
    });
  };
}

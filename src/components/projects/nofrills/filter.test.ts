import { describe, expect, it } from 'vitest';
import { bytes, filterBasket, summarize } from './filter';
import type { Product, Want } from './filter';

// Synthetic fixtures only — no real catalogue, network, or personal data.

function product(overrides: Partial<Product> & Pick<Product, 'sku'>): Product {
  return {
    name: `Synthetic ${overrides.sku}`,
    size: '100 g',
    cents: 250,
    ...overrides,
  };
}

describe('filterBasket', () => {
  it('returns rows in list order, not product order', () => {
    const products = [product({ sku: 'B', cents: 200 }), product({ sku: 'A', cents: 100 })];
    const list: Want[] = [
      { sku: 'A', qty: 2 },
      { sku: 'B', qty: 1 },
    ];
    expect(filterBasket(products, list)).toEqual([
      { sku: 'A', qty: 2, unitCents: 100, deal: false },
      { sku: 'B', qty: 1, unitCents: 200, deal: false },
    ]);
  });

  it('ignores products that are not wanted', () => {
    const products = [product({ sku: 'EXTRA', cents: 999 }), product({ sku: 'A', cents: 100 })];
    expect(filterBasket(products, [{ sku: 'A', qty: 3 }])).toEqual([
      { sku: 'A', qty: 3, unitCents: 100, deal: false },
    ]);
  });

  it('returns an empty array for an empty want list', () => {
    expect(filterBasket([product({ sku: 'A' })], [])).toEqual([]);
    expect(filterBasket([], [])).toEqual([]);
  });

  it('marks every want missing (preserving sku/qty and order) when there are no products', () => {
    expect(
      filterBasket([], [
        { sku: 'X', qty: 1 },
        { sku: 'Y', qty: 5 },
      ]),
    ).toEqual([
      { sku: 'X', qty: 1, unitCents: null, deal: false },
      { sku: 'Y', qty: 5, unitCents: null, deal: false },
    ]);
  });

  it('marks a want missing when its sku is absent, without affecting other rows', () => {
    const products = [product({ sku: 'A', cents: 100 })];
    expect(
      filterBasket(products, [
        { sku: 'MISS', qty: 4 },
        { sku: 'A', qty: 1 },
      ]),
    ).toEqual([
      { sku: 'MISS', qty: 4, unitCents: null, deal: false },
      { sku: 'A', qty: 1, unitCents: 100, deal: false },
    ]);
  });

  it('matches skus exactly: case- and whitespace-sensitively', () => {
    const products = [product({ sku: 'SKU-1', cents: 100 })];
    const list: Want[] = [
      { sku: 'sku-1', qty: 1 },
      { sku: 'SKU-1 ', qty: 1 },
      { sku: ' SKU-1', qty: 1 },
      { sku: 'SKU-1', qty: 1 },
    ];
    expect(filterBasket(products, list)).toEqual([
      { sku: 'sku-1', qty: 1, unitCents: null, deal: false },
      { sku: 'SKU-1 ', qty: 1, unitCents: null, deal: false },
      { sku: ' SKU-1', qty: 1, unitCents: null, deal: false },
      { sku: 'SKU-1', qty: 1, unitCents: 100, deal: false },
    ]);
  });

  it('does not match an empty-sku product to a non-empty want or vice versa', () => {
    const products = [product({ sku: '', cents: 100 })];
    expect(filterBasket(products, [{ sku: 'A', qty: 1 }])).toEqual([
      { sku: 'A', qty: 1, unitCents: null, deal: false },
    ]);
    // An exact empty sku is still an exact match.
    expect(filterBasket(products, [{ sku: '', qty: 2 }])).toEqual([
      { sku: '', qty: 2, unitCents: 100, deal: false },
    ]);
  });

  it('excludes sponsored products, so a sponsored-only sku is missing', () => {
    const products = [product({ sku: 'A', cents: 100, sponsored: true })];
    expect(filterBasket(products, [{ sku: 'A', qty: 1 }])).toEqual([
      { sku: 'A', qty: 1, unitCents: null, deal: false },
    ]);
  });

  it('treats sponsored:false and sponsored:undefined as eligible', () => {
    const products = [
      product({ sku: 'A', cents: 100, sponsored: false }),
      product({ sku: 'B', cents: 200 }),
    ];
    expect(
      filterBasket(products, [
        { sku: 'A', qty: 1 },
        { sku: 'B', qty: 1 },
      ]),
    ).toEqual([
      { sku: 'A', qty: 1, unitCents: 100, deal: false },
      { sku: 'B', qty: 1, unitCents: 200, deal: false },
    ]);
  });

  it('still matches the unique non-sponsored product when a sponsored product shares the sku', () => {
    const products = [
      product({ sku: 'A', cents: 999, sponsored: true }),
      product({ sku: 'A', cents: 100 }),
    ];
    expect(filterBasket(products, [{ sku: 'A', qty: 1 }])).toEqual([
      { sku: 'A', qty: 1, unitCents: 100, deal: false },
    ]);
  });

  it('marks a sku missing when the exact sku is duplicated, even if the copies are identical', () => {
    const products = [product({ sku: 'A', cents: 100 }), product({ sku: 'A', cents: 100 })];
    expect(filterBasket(products, [{ sku: 'A', qty: 2 }])).toEqual([
      { sku: 'A', qty: 2, unitCents: null, deal: false },
    ]);
  });

  it('marks a sku missing when duplicated with different price, sale price, name, or size', () => {
    const products = [
      product({ sku: 'A', cents: 100, saleCents: 50, name: 'First', size: '100 g' }),
      product({ sku: 'A', cents: 200, name: 'Second', size: '200 g' }),
      product({ sku: 'B', cents: 300 }),
    ];
    expect(
      filterBasket(products, [
        { sku: 'A', qty: 1 },
        { sku: 'B', qty: 1 },
      ]),
    ).toEqual([
      { sku: 'A', qty: 1, unitCents: null, deal: false },
      { sku: 'B', qty: 1, unitCents: 300, deal: false },
    ]);
  });

  it('marks a triplicated sku missing', () => {
    const products = [
      product({ sku: 'A', cents: 100 }),
      product({ sku: 'A', cents: 100 }),
      product({ sku: 'A', cents: 100 }),
    ];
    expect(filterBasket(products, [{ sku: 'A', qty: 1 }])).toEqual([
      { sku: 'A', qty: 1, unitCents: null, deal: false },
    ]);
  });

  it('does not let a duplicate of an unwanted sku affect wanted rows', () => {
    const products = [
      product({ sku: 'UNWANTED', cents: 1 }),
      product({ sku: 'UNWANTED', cents: 2 }),
      product({ sku: 'A', cents: 100 }),
    ];
    expect(filterBasket(products, [{ sku: 'A', qty: 1 }])).toEqual([
      { sku: 'A', qty: 1, unitCents: 100, deal: false },
    ]);
  });

  it('resolves each occurrence of a duplicated want independently, in order', () => {
    const products = [product({ sku: 'A', cents: 100, saleCents: 80 })];
    expect(
      filterBasket(products, [
        { sku: 'A', qty: 1 },
        { sku: 'MISS', qty: 2 },
        { sku: 'A', qty: 3 },
        { sku: 'MISS', qty: 4 },
      ]),
    ).toEqual([
      { sku: 'A', qty: 1, unitCents: 80, deal: true },
      { sku: 'MISS', qty: 2, unitCents: null, deal: false },
      { sku: 'A', qty: 3, unitCents: 80, deal: true },
      { sku: 'MISS', qty: 4, unitCents: null, deal: false },
    ]);
  });

  it('preserves qty verbatim on both known and missing rows', () => {
    const products = [product({ sku: 'A', cents: 100 })];
    expect(
      filterBasket(products, [
        { sku: 'A', qty: 0 },
        { sku: 'A', qty: 7 },
        { sku: 'NOPE', qty: 0 },
      ]),
    ).toEqual([
      { sku: 'A', qty: 0, unitCents: 100, deal: false },
      { sku: 'A', qty: 7, unitCents: 100, deal: false },
      { sku: 'NOPE', qty: 0, unitCents: null, deal: false },
    ]);
  });

  it('does not mutate its inputs', () => {
    const products = [product({ sku: 'A', cents: 100, saleCents: 90 })];
    const list: Want[] = [{ sku: 'A', qty: 2 }];
    const productsBefore = structuredClone(products);
    const listBefore = structuredClone(list);
    filterBasket(products, list);
    expect(products).toEqual(productsBefore);
    expect(list).toEqual(listBefore);
  });

  describe('sale price handling', () => {
    // [saleCents, expected unitCents, expected deal] for cents = 250.
    const cases: Array<[number | undefined, number, boolean]> = [
      [undefined, 250, false],
      [249, 249, true],
      [1, 1, true],
      [0, 0, true],
      [250, 250, false], // equal to cents: not a deal
      [251, 250, false], // above cents: fall back to cents
      [999, 250, false],
      [-1, 250, false], // negative: invalid
      [-250, 250, false],
      [99.5, 250, false], // non-integer: invalid
      [0.5, 250, false],
      [Number.NaN, 250, false],
      [Number.POSITIVE_INFINITY, 250, false],
      [Number.NEGATIVE_INFINITY, 250, false],
    ];

    it.each(cases)('cents=250 saleCents=%s -> unitCents=%s deal=%s', (saleCents, unitCents, deal) => {
      const products = [product({ sku: 'A', cents: 250, saleCents })];
      expect(filterBasket(products, [{ sku: 'A', qty: 1 }])).toEqual([
        { sku: 'A', qty: 1, unitCents, deal },
      ]);
    });

    it('a valid sale of 0 is a known zero price, not missing', () => {
      const products = [product({ sku: 'A', cents: 250, saleCents: 0 })];
      expect(filterBasket(products, [{ sku: 'A', qty: 4 }])).toEqual([
        { sku: 'A', qty: 4, unitCents: 0, deal: true },
      ]);
    });

    it('saleCents equal to a zero cents is not a deal (not lower)', () => {
      const products = [product({ sku: 'A', cents: 0, saleCents: 0 })];
      expect(filterBasket(products, [{ sku: 'A', qty: 1 }])).toEqual([
        { sku: 'A', qty: 1, unitCents: 0, deal: false },
      ]);
    });

    it('an invalid sale price never masks missing or duplicate rows', () => {
      const products = [
        product({ sku: 'DUP', cents: 100, saleCents: 50 }),
        product({ sku: 'DUP', cents: 100, saleCents: 50 }),
      ];
      expect(filterBasket(products, [{ sku: 'DUP', qty: 1 }])).toEqual([
        { sku: 'DUP', qty: 1, unitCents: null, deal: false },
      ]);
    });
  });
});

describe('summarize', () => {
  it('returns zero subtotal and zero missing for no rows', () => {
    expect(summarize([])).toEqual({ subtotal: 0, missing: 0 });
  });

  it('sums qty * unitCents over known rows', () => {
    expect(
      summarize([
        { sku: 'A', qty: 2, unitCents: 100, deal: false },
        { sku: 'B', qty: 3, unitCents: 50, deal: true },
        { sku: 'C', qty: 1, unitCents: 1, deal: false },
      ]),
    ).toEqual({ subtotal: 351, missing: 0 });
  });

  it('counts missing rows (unitCents null), not missing units, and excludes them from the subtotal', () => {
    expect(
      summarize([
        { sku: 'A', qty: 10, unitCents: null, deal: false },
        { sku: 'B', qty: 2, unitCents: 100, deal: false },
        { sku: 'C', qty: 99, unitCents: null, deal: false },
      ]),
    ).toEqual({ subtotal: 200, missing: 2 });
  });

  it('treats a zero unit price as known, not missing', () => {
    expect(
      summarize([
        { sku: 'FREE', qty: 5, unitCents: 0, deal: true },
        { sku: 'GONE', qty: 1, unitCents: null, deal: false },
      ]),
    ).toEqual({ subtotal: 0, missing: 1 });
  });

  it('reports all rows missing when every unitCents is null', () => {
    expect(
      summarize([
        { sku: 'A', qty: 1, unitCents: null, deal: false },
        { sku: 'B', qty: 1, unitCents: null, deal: false },
      ]),
    ).toEqual({ subtotal: 0, missing: 2 });
  });

  it('a zero-qty known row contributes zero and is not missing', () => {
    expect(summarize([{ sku: 'A', qty: 0, unitCents: 100, deal: false }])).toEqual({
      subtotal: 0,
      missing: 0,
    });
  });

  it('composes with filterBasket end to end', () => {
    const products = [
      product({ sku: 'DEAL', cents: 250, saleCents: 200 }),
      product({ sku: 'PLAIN', cents: 100 }),
      product({ sku: 'SPONSORED', cents: 500, sponsored: true }),
      product({ sku: 'DUP', cents: 100 }),
      product({ sku: 'DUP', cents: 100 }),
    ];
    const rows = filterBasket(products, [
      { sku: 'DEAL', qty: 2 }, // 2 * 200 = 400
      { sku: 'PLAIN', qty: 3 }, // 3 * 100 = 300
      { sku: 'SPONSORED', qty: 1 }, // missing
      { sku: 'DUP', qty: 1 }, // missing (duplicate)
      { sku: 'ABSENT', qty: 7 }, // missing
    ]);
    expect(summarize(rows)).toEqual({ subtotal: 700, missing: 3 });
  });
});

describe('bytes', () => {
  it('counts UTF-8 bytes for ASCII and empty strings', () => {
    expect(bytes('')).toBe(0);
    expect(bytes('a')).toBe(1);
    expect(bytes('hello world')).toBe(11);
    expect(bytes('line1\nline2\tend')).toBe(15);
  });

  it('counts 2-byte UTF-8 sequences', () => {
    expect(bytes('é')).toBe(2); // U+00E9 precomposed
    expect(bytes('ñ')).toBe(2); // U+00F1
    expect(bytes('½')).toBe(2); // U+00BD
    expect(bytes('éé')).toBe(4);
  });

  it('counts a combining sequence by its UTF-8 bytes, not code points', () => {
    // 'e' + U+0301 combining acute: 1 + 2 bytes, though one grapheme / two code units.
    expect(bytes('e\u0301')).toBe(3);
  });

  it('counts 3-byte UTF-8 sequences', () => {
    expect(bytes('€')).toBe(3); // U+20AC
    expect(bytes('中')).toBe(3); // U+4E2D
    expect(bytes('✓')).toBe(3); // U+2713
  });

  it('counts 4-byte UTF-8 sequences (astral planes / surrogate pairs)', () => {
    expect(bytes('😀')).toBe(4); // U+1F600
    expect(bytes('𝄞')).toBe(4); // U+1D11E
    expect(bytes('😀😀')).toBe(8);
  });

  it('sums mixed-width text', () => {
    // a(1) + é(2) + €(3) + 😀(4)
    expect(bytes('aé€😀')).toBe(10);
  });

  it('scales linearly with repetition', () => {
    expect(bytes('é'.repeat(100))).toBe(200);
    expect(bytes('€'.repeat(100))).toBe(300);
    expect(bytes('😀'.repeat(100))).toBe(400);
    expect(bytes('x'.repeat(1000))).toBe(1000);
  });
});

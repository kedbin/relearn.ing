export type Product = {
  sku: string;
  name: string;
  size: string;
  cents: number;
  saleCents?: number;
  sponsored?: boolean;
};

export type Want = { sku: string; qty: number };

export function filterBasket(
  products: Product[],
  list: Want[],
): { sku: string; qty: number; unitCents: number | null; deal: boolean }[] {
  const bySku = new Map<string, Product | null>();
  for (const product of products) {
    if (product.sponsored) continue;
    // A repeated exact sku is ambiguous, so mark it missing/duplicated.
    bySku.set(product.sku, bySku.has(product.sku) ? null : product);
  }

  return list.map((want) => {
    const product = bySku.get(want.sku);
    if (!product) {
      return { sku: want.sku, qty: want.qty, unitCents: null, deal: false };
    }

    const saleCents = product.saleCents;
    const deal =
      saleCents !== undefined &&
      Number.isInteger(saleCents) &&
      saleCents >= 0 &&
      saleCents < product.cents;

    return {
      sku: want.sku,
      qty: want.qty,
      unitCents: deal ? saleCents : product.cents,
      deal,
    };
  });
}

export function summarize(
  rows: ReturnType<typeof filterBasket>,
): { subtotal: number; missing: number } {
  let subtotal = 0;
  let missing = 0;
  for (const row of rows) {
    if (row.unitCents === null) {
      missing += 1;
    } else {
      subtotal += row.qty * row.unitCents;
    }
  }
  return { subtotal, missing };
}

const encoder = new TextEncoder();

export function bytes(text: string): number {
  return encoder.encode(text).length;
}

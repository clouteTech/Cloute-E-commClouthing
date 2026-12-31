/**
 * Size-wise stock. One row per size of a product:
 *  - stockQuantity: units of that size the store has taken in (set by the administrator),
 *  - soldQuantity: units of that size sold on orders that are not cancelled,
 *  - availableQuantity: what customers can still buy (stock - sold, never below 0).
 *
 * The product keeps its overall `stock` (units available, as before) and `sold`; for a product with sizes they are
 * the totals of its rows, so every page that reads them keeps working.
 */
import { Product } from '../models/product.model';

export interface SizeStock {
  size: string;
  stockQuantity: number;
  soldQuantity: number;
  availableQuantity: number;
}

/** Shown when a customer picks a size that has run out. */
export const SIZE_OUT_OF_STOCK = 'This size is currently out of stock.';

const whole = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};

export const sizeRow = (size: string, stockQuantity: number, soldQuantity: number): SizeStock => {
  const stock = whole(stockQuantity);
  const sold = whole(soldQuantity);
  return { size, stockQuantity: stock, soldQuantity: sold, availableQuantity: Math.max(0, stock - sold) };
};

/** Overall totals of a product's sizes. */
export function sizeTotals(rows: readonly SizeStock[]): { stock: number; sold: number; available: number } {
  return rows.reduce(
    (t, r) => ({ stock: t.stock + r.stockQuantity, sold: t.sold + r.soldQuantity, available: t.available + r.availableQuantity }),
    { stock: 0, sold: 0, available: 0 },
  );
}

/**
 * The size rows of a product, one per size in `sizes`, in that order. Rows already saved keep their numbers.
 * A product saved before sizes had their own stock has its overall available and sold units shared out over its
 * sizes (the first sizes get any remainder), so the totals stay exactly as they were.
 */
export function sizeRowsFor(sizes: readonly string[], saved: unknown, overall: { stock?: number; sold?: number }): SizeStock[] {
  const known = new Map<string, SizeStock>();
  if (Array.isArray(saved)) {
    for (const row of saved) {
      if (row && typeof row.size === 'string') known.set(row.size, sizeRow(row.size, row.stockQuantity, row.soldQuantity));
    }
  }
  if (!sizes.length) return [];
  if (known.size) return sizes.map((size) => known.get(size) ?? sizeRow(size, 0, 0));
  const share = (total: number, i: number) => Math.floor(total / sizes.length) + (i < total % sizes.length ? 1 : 0);
  const available = whole(overall.stock ?? 10);
  const sold = whole(overall.sold ?? 0);
  return sizes.map((size, i) => sizeRow(size, share(available, i) + share(sold, i), share(sold, i)));
}

/**
 * Units of this size a customer can still buy. A product without size-wise stock (jewellery, or a server that does not
 * keep it) falls back to its overall stock. Inactive products have none.
 */
export function availableFor(product: Pick<Product, 'status' | 'stock' | 'sizeStock'>, size?: string): number {
  if (product.status === 'inactive') return 0;
  const rows = product.sizeStock;
  if (rows?.length && size) {
    const row = rows.find((r) => r.size === size);
    return row ? row.availableQuantity : 0;
  }
  return product.stock ?? Number.POSITIVE_INFINITY;
}

/** True when the size has run out (while the product itself may still have other sizes). */
export const sizeSoldOut = (product: Pick<Product, 'status' | 'stock' | 'sizeStock'>, size: string): boolean => availableFor(product, size) <= 0;

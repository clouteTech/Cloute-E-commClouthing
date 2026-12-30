import { CategoryId } from '../models/category.model';

/** GST slabs a product can be given, in per cent. */
export const GST_SLABS = [0, 3, 5, 12, 18, 28] as const;
export type GstSlab = (typeof GST_SLABS)[number];

/** A rate that applies while the unit selling price (after discount, before GST) is at most `upTo` rupees. */
export interface PriceBand {
  /** null: any price. */
  upTo: number | null;
  rate: GstSlab;
}

export interface CategoryTax {
  /** HSN code printed on the invoice. */
  hsn: string;
  /** Checked in order; the first band the price fits is used. */
  bands: readonly PriceBand[];
}

/** Ready-made garments: 5% up to ₹2,500 a piece, 18% above. */
const GARMENTS: readonly PriceBand[] = [{ upTo: 2500, rate: 5 }, { upTo: null, rate: 18 }];

/**
 * The GST rate and HSN code used for a product that has none of its own. A rate or HSN code set on the product
 * (Admin > Products) always wins. Check these defaults with the company's accountant before issuing real invoices.
 */
export const CATEGORY_TAX: Record<CategoryId, CategoryTax> = {
  'dresses-gowns': { hsn: '6204', bands: GARMENTS },
  'kurtas-sets': { hsn: '6204', bands: GARMENTS },
  'winter-wear': { hsn: '6110', bands: GARMENTS },
  'casual-wear': { hsn: '6204', bands: GARMENTS },
  // Sarees are taxed as fabric.
  sarees: { hsn: '5407', bands: [{ upTo: null, rate: 5 }] },
  // Imitation jewellery.
  jewellery: { hsn: '7117', bands: [{ upTo: null, rate: 3 }] },
};

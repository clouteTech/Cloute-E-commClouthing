import { CategoryId } from '../models/category.model';
import { CATEGORY_TAX, GST_SLABS, GstSlab } from './gst-config';

/**
 * The one place GST is worked out. Checkout, the order, the invoice page and the PDF all use these functions,
 * so they always show the same figures.
 *
 * Amounts go in and come out in rupees but are calculated in whole paise, and every total is the sum of the
 * rounded line amounts, so line, slab and invoice totals always add up exactly.
 */

/** Thrown when GST cannot be worked out: missing state, unconfigured rate or a bad amount. */
export class GstError extends Error {
  override readonly name = 'GstError';
}

export type SupplyType = 'intra-state' | 'inter-state';

export interface TaxProfile {
  rate: GstSlab;
  hsn: string;
}

/** The tax fields a product can carry. Both are optional: the category's default is used for a missing one. */
export interface Taxable {
  name?: string;
  category?: CategoryId | string;
  gstRate?: number | null;
  hsn?: string | null;
}

export interface LineTax {
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  tax: number;
  /** taxable + tax */
  total: number;
}

export interface SlabTax {
  rate: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  tax: number;
}

export interface GstTotals {
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  tax: number;
  /** One row per GST rate used, lowest first. */
  slabs: SlabTax[];
}

/** 15 characters: state code, PAN, entity number, Z, check character. */
export const GSTIN_PATTERN = /^(0[1-9]|[1-3]\d)[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export const isGstSlab = (value: unknown): value is GstSlab => GST_SLABS.includes(value as GstSlab);
export const isHsn = (value: unknown): value is string => typeof value === 'string' && /^\d{4}(\d{2}){0,2}$/.test(value);

const toPaise = (rupees: number) => Math.round(rupees * 100);
const toRupees = (paise: number) => paise / 100;

/** Adds rupee amounts without floating-point drift. */
export const addRupees = (...amounts: number[]): number => toRupees(amounts.reduce((sum, a) => sum + toPaise(a), 0));

/**
 * The GST rate and HSN code for a product sold at `unitPrice` (after discount, before GST).
 * The product's own settings win; otherwise its category's default for that price.
 */
export function taxProfile(product: Taxable, unitPrice: number): TaxProfile {
  const label = product.name?.trim() || 'a product';
  const rule = CATEGORY_TAX[product.category as CategoryId];
  const own = product.gstRate;
  const rate = own !== null && own !== undefined ? own : rule?.bands.find((b) => b.upTo === null || unitPrice <= b.upTo)?.rate;
  if (rate === undefined) throw new GstError(`No GST rate is set for ${label}.`);
  if (!isGstSlab(rate)) throw new GstError(`${rate}% is not a GST rate this store uses (${label}).`);
  const hsn = product.hsn?.trim() || rule?.hsn || '';
  if (!isHsn(hsn)) throw new GstError(`No valid HSN code is set for ${label}.`);
  return { rate, hsn };
}

/**
 * GST on one line. `amount` is the taxable value (price after discount × quantity), and GST is added on top.
 * With `inclusive` it is instead an amount that already contains GST, which is taken out of it: used for orders
 * placed while prices still included GST, so their invoice still totals what was paid.
 * Same-state supplies split the tax into CGST and SGST; other supplies carry it all as IGST, never both.
 */
export function lineTax(amount: number, rate: number, supply: SupplyType, inclusive = false): LineTax {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) throw new GstError('The taxable amount is missing or invalid.');
  if (!isGstSlab(rate)) throw new GstError(`${rate}% is not a GST rate this store uses.`);
  const gross = toPaise(amount);
  const taxable = inclusive ? Math.round((gross * 100) / (100 + rate)) : gross;
  const tax = inclusive ? gross - taxable : Math.round((taxable * rate) / 100);
  const intra = supply === 'intra-state';
  const cgst = intra ? Math.floor(tax / 2) : 0;
  return {
    taxable: toRupees(taxable),
    cgst: toRupees(cgst),
    sgst: toRupees(intra ? tax - cgst : 0),
    igst: toRupees(intra ? 0 : tax),
    tax: toRupees(tax),
    total: toRupees(taxable + tax),
  };
}

/** Totals and the per-rate summary of already-calculated lines. */
export function gstTotals(lines: readonly (LineTax & { rate: number })[]): GstTotals {
  const sum = (items: readonly LineTax[], key: keyof LineTax) => addRupees(...items.map((i) => i[key]));
  const rates = [...new Set(lines.map((l) => l.rate))].sort((a, b) => a - b);
  return {
    taxable: sum(lines, 'taxable'),
    cgst: sum(lines, 'cgst'),
    sgst: sum(lines, 'sgst'),
    igst: sum(lines, 'igst'),
    tax: sum(lines, 'tax'),
    slabs: rates.map((rate) => {
      const group = lines.filter((l) => l.rate === rate);
      return { rate, taxableValue: sum(group, 'taxable'), cgst: sum(group, 'cgst'), sgst: sum(group, 'sgst'), igst: sum(group, 'igst'), tax: sum(group, 'tax') };
    }),
  };
}

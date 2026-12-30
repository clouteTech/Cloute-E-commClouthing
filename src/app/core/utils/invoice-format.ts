import { Invoice, InvoiceAddress, InvoiceLine } from '../models/invoice.model';

/** Shared by the invoice page and the PDF, so both word things the same way. Blank parts are left out. */
export const cityLine = (a: InvoiceAddress): string => [[a.city, a.state].filter(Boolean).join(', '), a.pincode].filter(Boolean).join(' - ');

export const productMeta = (l: InvoiceLine): string => [l.productId ? `ID: ${l.productId}` : '', l.category ?? ''].filter(Boolean).join('  |  ');

/** What one unit sold for after discount: before GST, or including it on older orders. */
export const paidPrice = (l: InvoiceLine): number => l.price ?? (l.quantity ? l.total / l.quantity : 0);

/** True when the invoice carries a GST breakdown. */
export const hasGst = (inv: Invoice): boolean => !!inv.taxMode;

export const isIntraState = (inv: Invoice): boolean => inv.supplyType === 'intra-state';

/** "9%", "2.5%", "1.5%" */
export const percent = (rate: number): string => `${Number(rate.toFixed(2))}%`;

/** The tax columns of the product table: CGST and SGST for a same-state sale, IGST otherwise. Never both. */
export const taxColumns = (inv: Invoice): readonly ('cgst' | 'sgst' | 'igst')[] => (isIntraState(inv) ? ['cgst', 'sgst'] : ['igst']);

export const TAX_LABEL = { cgst: 'CGST', sgst: 'SGST', igst: 'IGST' } as const;

/** The rate of one tax column for a line: half the GST rate for CGST and SGST, all of it for IGST. */
export const columnRate = (rate: number, column: 'cgst' | 'sgst' | 'igst'): number => (column === 'igst' ? rate : rate / 2);

export interface TaxSummaryRow {
  label: string;
  /** "on ₹2,899.00" */
  base: number;
  amount: number;
}

/** One row per tax and rate, e.g. "CGST @ 9%" and "SGST @ 9%", or "IGST @ 18%". */
export function taxSummaryRows(inv: Invoice): TaxSummaryRow[] {
  return inv.totals.gstSummary.flatMap((slab) =>
    taxColumns(inv).map((column) => ({
      label: `${TAX_LABEL[column]} @ ${percent(columnRate(slab.rate, column))}`,
      base: slab.taxableValue,
      amount: slab[column],
    })),
  );
}

/** The seller's GSTIN, or a plain statement that none has been configured. */
export const sellerGstin = (inv: Invoice): string => inv.company.gstin?.trim() || 'Not configured';

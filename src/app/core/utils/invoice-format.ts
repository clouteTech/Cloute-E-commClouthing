import { InvoiceAddress, InvoiceLine } from '../models/invoice.model';

/** Shared by the invoice page and the PDF, so both word things the same way. Blank parts are left out. */
export const cityLine = (a: InvoiceAddress): string => [[a.city, a.state].filter(Boolean).join(', '), a.pincode].filter(Boolean).join(' - ');

export const productMeta = (l: InvoiceLine): string => [l.productId ? `ID: ${l.productId}` : '', l.category ?? ''].filter(Boolean).join('  |  ');

/** What one unit actually cost, after discount. */
export const paidPrice = (l: InvoiceLine): number => (l.quantity ? l.total / l.quantity : 0);

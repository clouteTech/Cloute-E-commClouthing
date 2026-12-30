import { CartLine } from '../models/product.model';
import { OrderSummary } from '../models/order.model';
import { GstError, SupplyType, TaxProfile, addRupees, gstTotals, lineTax, taxProfile } from '../tax/gst';

/** The line's GST rate and HSN: as fixed on the order, else from the product (or its category) at today's price. */
export const lineProfile = (line: CartLine): TaxProfile =>
  line.gst ?? taxProfile(line.product, line.quantity ? line.total / line.quantity : line.product.price);

/**
 * GST for the lines. The total GST is the same for either supply type; only the CGST/SGST/IGST split differs.
 * Lines whose rate is not configured are left out and named in `error`.
 */
export function taxLines(lines: readonly CartLine[], supply: SupplyType) {
  const rows = [];
  let error: string | undefined;
  for (const line of lines) {
    try {
      const { rate } = lineProfile(line);
      rows.push({ ...lineTax(line.total, rate, supply), rate });
    } catch (e) {
      if (!(e instanceof GstError)) throw e;
      error ??= e.message;
    }
  }
  return { ...gstTotals(rows), error };
}

/** `delivery` is null until a pincode has been checked; the total then excludes it. GST is added to the price after discount. */
export function summarize(lines: readonly CartLine[], delivery: number | null = null): OrderSummary {
  const subtotal = addRupees(...lines.map((l) => l.product.originalPrice * l.quantity));
  const net = addRupees(...lines.map((l) => l.total));
  const gst = taxLines(lines, 'inter-state');
  const charge = net ? delivery : 0;
  return {
    subtotal,
    discount: addRupees(subtotal, -net),
    delivery: charge ?? 0,
    taxable: gst.taxable,
    tax: gst.tax,
    ...(gst.error ? { taxError: gst.error } : {}),
    total: addRupees(net, gst.tax, charge ?? 0),
    deliveryPending: charge === null,
  };
}

/** Arrival date for an order placed on `from` with a delivery time of `days`. */
export function estimatedDelivery(from: string | Date = new Date(), days = 4): Date {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  return date;
}

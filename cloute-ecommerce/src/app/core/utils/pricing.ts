import { CartLine } from '../models/product.model';
import { OrderSummary } from '../models/order.model';

/** `delivery` is null until a pincode has been checked; the total then excludes it. */
export function summarize(lines: readonly CartLine[], delivery: number | null = null): OrderSummary {
  const subtotal = lines.reduce((sum, l) => sum + l.product.originalPrice * l.quantity, 0);
  const net = lines.reduce((sum, l) => sum + l.total, 0);
  const charge = net ? delivery : 0;
  return { subtotal, discount: subtotal - net, delivery: charge ?? 0, total: net + (charge ?? 0), deliveryPending: charge === null };
}

/** Arrival date for an order placed on `from` with a delivery time of `days`. */
export function estimatedDelivery(from: string | Date = new Date(), days = 4): Date {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  return date;
}

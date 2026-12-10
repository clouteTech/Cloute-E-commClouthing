import { CartLine } from '../models/product.model';
import { OrderSummary } from '../models/order.model';

export const FREE_DELIVERY_FROM = 500;
export const DELIVERY_FEE = 49;

export function summarize(lines: readonly CartLine[]): OrderSummary {
  const subtotal = lines.reduce((sum, l) => sum + l.product.originalPrice * l.quantity, 0);
  const net = lines.reduce((sum, l) => sum + l.total, 0);
  const delivery = !net || net >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE;
  return { subtotal, discount: subtotal - net, delivery, total: net + delivery };
}

/** Demo estimate. Replace with the courier API's date. */
export function estimatedDelivery(from: string | Date = new Date()): Date {
  const date = new Date(from);
  date.setDate(date.getDate() + 4);
  return date;
}

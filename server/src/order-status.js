// Server copy of the rules in src/app/core/utils/order-status.ts. Keep the two in step.
import { daysBetween } from './dates.js';

export const DEFAULT_DAYS = 4;

export function orderStatus(order, now = new Date()) {
  if (order.cancelledAt) return 'Cancelled';
  const days = order.delivery?.days ?? DEFAULT_DAYS;
  const elapsed = daysBetween(order.placedAt, now);
  if (elapsed >= days) return 'Delivered';
  if (elapsed >= Math.max(1, days - 1)) return 'Out for Delivery';
  if (elapsed >= Math.max(1, Math.round(days / 2))) return 'Shipped';
  if (elapsed >= 1) return 'Packed';
  return 'Order Confirmed';
}

export const canCancel = (order) => ['Order Placed', 'Order Confirmed', 'Packed'].includes(orderStatus(order));
export const canReturn = (order) => orderStatus(order) === 'Delivered' && !order.returnRequest;

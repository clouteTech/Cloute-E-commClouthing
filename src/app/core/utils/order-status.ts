import { Order } from '../models/order.model';

/** Demo timeline: stages advance by calendar day over the quoted delivery time. Keep in step with server/src/order-status.js. */
const DEFAULT_DAYS = 4;

function steps(days: number) {
  return [
    { label: 'Order Placed', short: 'Order Placed', day: 0 }, { label: 'Order Confirmed', short: 'Confirmed', day: 0 },
    { label: 'Packed', short: 'Packed', day: Math.min(1, days) },
    { label: 'Shipped', short: 'Shipped', day: Math.max(1, Math.round(days / 2)) },
    { label: 'Out for Delivery', short: 'Out for Delivery', day: Math.max(1, days - 1) },
    { label: 'Delivered', short: 'Delivered', day: days },
  ];
}

export function orderProgress(order: Order, now = new Date()) {
  const startOfDay = (value: string | Date) => new Date(value).setHours(0, 0, 0, 0);
  const elapsed = Math.round((startOfDay(now) - startOfDay(order.placedAt)) / 86_400_000);
  return steps(order.delivery?.days ?? DEFAULT_DAYS).map((step) => {
    const date = new Date(order.placedAt);
    date.setDate(date.getDate() + step.day);
    return { ...step, date, done: elapsed >= step.day };
  });
}

export function orderStatus(order: Order): string {
  if (order.cancelledAt) return 'Cancelled';
  return orderProgress(order).filter((s) => s.done).at(-1)?.label ?? 'Order Placed';
}

const CANCELLABLE = ['Order Placed', 'Order Confirmed', 'Packed'];

/** Business rule: an order can be cancelled until it ships. */
export function canCancel(order: Order): boolean {
  return CANCELLABLE.includes(orderStatus(order));
}

/** Business rule: returns and exchanges open once an order is delivered, once per order. */
export function canReturn(order: Order): boolean {
  return orderStatus(order) === 'Delivered' && !order.returnRequest;
}

/** Theme-safe badge colours: only theme variables and red for cancellations. */
export function statusBadgeClass(status: string): string {
  if (status === 'Cancelled') return 'bg-red-50 text-red-700';
  if (status === 'Delivered') return 'bg-primary text-white';
  return 'bg-section text-deep';
}

export function statusMessage(status: string): string {
  switch (status) {
    case 'Order Placed': return 'We have received your order.';
    case 'Order Confirmed': return 'Your order is confirmed and will be packed soon.';
    case 'Packed': return 'Your order is packed and waiting for pickup.';
    case 'Shipped': return 'Your package is on its way to the local delivery hub.';
    case 'Out for Delivery': return 'Your package is out for delivery today.';
    case 'Delivered': return 'Your package has been delivered.';
    case 'Cancelled': return 'This order was cancelled.';
    default: return '';
  }
}

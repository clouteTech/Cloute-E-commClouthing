import { Order } from '../models/order.model';

/** Demo timeline: stages advance by calendar day. Replace with courier data. */
const STEPS = [
  { label: 'Order Placed', day: 0 }, { label: 'Order Confirmed', day: 0 }, { label: 'Packed', day: 1 },
  { label: 'Shipped', day: 2 }, { label: 'Out for Delivery', day: 3 }, { label: 'Delivered', day: 4 },
];

export function orderProgress(order: Order, now = new Date()) {
  const startOfDay = (value: string | Date) => new Date(value).setHours(0, 0, 0, 0);
  const elapsed = Math.round((startOfDay(now) - startOfDay(order.placedAt)) / 86_400_000);
  return STEPS.map((step) => {
    const date = new Date(order.placedAt);
    date.setDate(date.getDate() + step.day);
    return { ...step, date, done: elapsed >= step.day };
  });
}

export function orderStatus(order: Order): string {
  return orderProgress(order).filter((s) => s.done).at(-1)?.label ?? 'Order Placed';
}

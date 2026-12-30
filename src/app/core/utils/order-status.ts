import { DELIVERY_STAGES, DeliveryRecord, DeliveryStatus, savedDelivery, withStatus } from '../delivery/delivery-status';
import { Order } from '../models/order.model';

/**
 * An order's delivery status. Order Management saves it (see core/delivery/delivery-status.ts); an order no
 * administrator has updated yet follows the calendar over the quoted delivery time, as before.
 */
const DEFAULT_DAYS = 4;
const DAY_MS = 86_400_000;

/** Planned day of each stage (Pending to Delivered), counted from the order date. */
function plannedDays(order: Order): number[] {
  const days = order.delivery?.days ?? DEFAULT_DAYS;
  return [0, 0, Math.min(1, days), Math.max(1, Math.round(days / 2)), days];
}

function plannedDates(order: Order): Date[] {
  return plannedDays(order).map((day) => {
    const date = new Date(order.placedAt);
    date.setDate(date.getDate() + day);
    return date;
  });
}

const startOfDay = (value: string | Date) => new Date(value).setHours(0, 0, 0, 0);

/** The status an order has before anyone updates it: sample orders bring their own, real ones follow the calendar. */
function startingRecord(order: Order, now: Date): DeliveryRecord {
  if (order.tracking) return order.tracking;
  const elapsed = Math.round((startOfDay(now) - startOfDay(order.placedAt)) / DAY_MS);
  const dates = plannedDates(order);
  const days = plannedDays(order);
  const reached = DELIVERY_STAGES.filter((_, i) => i === 0 || elapsed >= days[i]);
  const history = reached.map((status, i) => ({ status, at: dates[i].toISOString(), by: 'System' }));
  return { status: reached.at(-1)!, updatedAt: history.at(-1)!.at, history };
}

/** The order's delivery record: saved by Order Management, or its starting one. */
export function deliveryOf(order: Order, now = new Date()): DeliveryRecord {
  const record = savedDelivery(order.id) ?? startingRecord(order, now);
  // Cancelled by the customer before any record was saved for it.
  if (order.cancelledAt && record.status !== 'Cancelled') {
    const before = { ...record, history: record.history.filter((change) => change.at <= order.cancelledAt!) };
    return withStatus(before.history.length ? before : record, 'Cancelled', 'Customer', 'Cancelled by the customer', order.cancelledAt);
  }
  return record;
}

/** The five delivery stages, with the date each was reached or is expected, and whether it is done. */
export function orderProgress(order: Order, now = new Date()) {
  const record = deliveryOf(order, now);
  const planned = plannedDates(order);
  const reachedAt = new Map(record.history.filter((c) => c.status !== 'Cancelled').map((c) => [c.status, new Date(c.at)]));
  const last = DELIVERY_STAGES.reduce((latest, stage, i) => (reachedAt.has(stage) ? i : latest), 0);
  // A late order moves its expected dates back by the same delay.
  const delay = Math.max(0, startOfDay(now) - startOfDay(planned[last]));
  // A stage Order Management skipped counts as done when the next recorded one was reached.
  const doneBy: Date[] = [];
  for (let i = last, carry = new Date(planned[last].getTime() + delay); i >= 0; i--) {
    carry = reachedAt.get(DELIVERY_STAGES[i]) ?? carry;
    doneBy[i] = carry;
  }
  return DELIVERY_STAGES.map((label, i) => ({
    label,
    short: label,
    date: i <= last ? doneBy[i] : new Date(planned[i].getTime() + delay),
    done: i <= last,
    /** When the stage was actually reached, or null while it is pending. */
    reachedAt: i <= last ? (reachedAt.get(label) ?? null) : null,
  }));
}

/** When the order is expected, or was delivered. Null for a cancelled order. */
export function expectedDelivery(order: Order, now = new Date()): Date | null {
  return orderStatus(order) === 'Cancelled' ? null : orderProgress(order, now).at(-1)!.date;
}

export type PaymentState = 'Paid' | 'Pending' | 'Refunded' | 'Cancelled';

/** Online payments are taken at checkout and refunded on cancellation; cash on delivery (older orders) is paid at the door. */
export function paymentState(order: Order): PaymentState {
  const status = orderStatus(order);
  const cod = order.payment === 'Cash on Delivery';
  if (status === 'Cancelled') return cod ? 'Cancelled' : 'Refunded';
  if (cod && status !== 'Delivered') return 'Pending';
  return 'Paid';
}

export function orderStatus(order: Order): DeliveryStatus {
  return deliveryOf(order).status;
}

export const isCancelled = (order: Order) => orderStatus(order) === 'Cancelled';

const CANCELLABLE: readonly DeliveryStatus[] = ['Pending', 'Confirmed', 'Processing'];

/** Business rule: a customer can cancel an order until it ships. */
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

/** Admin console badge colours, one per delivery status. */
export const DELIVERY_BADGES: Record<DeliveryStatus, string> = {
  Pending: 'bg-slate-100 text-slate-700',
  Confirmed: 'bg-teal-50 text-teal-800',
  Processing: 'bg-amber-50 text-amber-800',
  Shipped: 'bg-blue-50 text-blue-700',
  Delivered: 'bg-green-50 text-green-700',
  Cancelled: 'bg-red-50 text-red-700',
};

export function statusMessage(status: string): string {
  switch (status) {
    case 'Pending': return 'We have received your order.';
    case 'Confirmed': return 'Your order is confirmed and will be prepared soon.';
    case 'Processing': return 'Your order is being packed at our warehouse.';
    case 'Shipped': return 'Your package is on its way to the local delivery hub.';
    case 'Delivered': return 'Your package has been delivered.';
    case 'Cancelled': return 'This order was cancelled.';
    default: return '';
  }
}

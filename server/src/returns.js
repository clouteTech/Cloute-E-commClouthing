// Rules for returns, refunds and exchanges. Pure functions, so the routes and the tests share one definition.
import { addDays, daysBetween, istDay } from './dates.js';
import { DEFAULT_DAYS, orderStatus } from './order-status.js';

export const RETURN_WINDOW_DAYS = 5;

export const REASONS = [
  'Product damaged',
  'Wrong product received',
  'Product defective',
  'Size or fit issue',
  'Product not as described',
  'Missing accessories',
  'Other',
];

export const RETURN_FLOW = ['Refund Requested', 'Return Approved', 'Product Pickup Scheduled', 'Product Received', 'Refund Processing', 'Refund Completed'];
export const EXCHANGE_FLOW = ['Exchange Requested', 'Exchange Approved', 'Pickup Scheduled', 'Product Received', 'Replacement Processing', 'Replacement Shipped', 'Exchange Completed'];
export const REJECTED = { return: 'Refund Rejected', exchange: 'Exchange Rejected' };

export const flowOf = (type) => (type === 'exchange' ? EXCHANGE_FLOW : RETURN_FLOW);
export const initialStatus = (type) => flowOf(type)[0];
export const isFinal = (type, status) => status === flowOf(type).at(-1) || status === REJECTED[type];

/** Statuses an administrator may move a request to: the next step only. Rejection is possible until the product is received. */
export function nextStatuses(type, status) {
  const flow = flowOf(type);
  const at = flow.indexOf(status);
  if (at < 0 || at === flow.length - 1) return [];
  const next = [flow[at + 1]];
  if (at < flow.indexOf('Product Received')) next.push(REJECTED[type]);
  return next;
}

/** The day an order counts as delivered, in IST: the order date plus the quoted delivery days. */
export const deliveredOn = (order) => istDay(addDays(order.placedAt, order.delivery?.days ?? DEFAULT_DAYS));
export const deadlineOn = (delivered) => istDay(addDays(`${delivered}T06:30:00Z`, RETURN_WINDOW_DAYS));

/** Whether an order line can still be returned or exchanged today. */
export function eligibility(order, now = new Date()) {
  const delivered = deliveredOn(order);
  const deadline = deadlineOn(delivered);
  const base = { deliveredOn: delivered, deadlineOn: deadline };
  if (order.cancelledAt) return { ...base, eligible: false, code: 'CANCELLED', message: 'This order was cancelled.' };
  if (orderStatus(order, now) !== 'Delivered') {
    return { ...base, eligible: false, code: 'NOT_DELIVERED', message: 'Returns open once the order has been delivered.' };
  }
  const daysLeft = daysBetween(now, `${deadline}T06:30:00Z`);
  if (daysLeft < 0) {
    return { ...base, eligible: false, code: 'EXPIRED', daysLeft: 0, message: `The ${RETURN_WINDOW_DAYS}-day return period ended on ${deadline}.` };
  }
  return { ...base, eligible: true, code: 'OK', daysLeft, message: daysLeft === 0 ? 'Last day to request a return.' : `${daysLeft} day${daysLeft === 1 ? '' : 's'} left to request a return.` };
}

export function refundMethod(payment) {
  return payment === 'Cash on Delivery'
    ? 'Bank transfer or UPI (our team will contact you for details)'
    : `Original payment method (${payment})`;
}

/** Colours and sizes a product can be exchanged into, minus anything marked unavailable. */
export function variantsOf(product) {
  const gone = new Set(product.unavailable ?? []);
  const open = (list) => (list ?? []).filter((v) => !gone.has(v));
  return { sizes: product.sizes ?? [], colors: product.colors ?? [], availableSizes: open(product.sizes), availableColors: open(product.colors) };
}

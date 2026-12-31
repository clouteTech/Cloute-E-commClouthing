import { Order } from '../models/order.model';
import { ReturnRequest } from '../models/return.model';
import { orderProgress, orderStatus } from './order-status';

export const RETURN_WINDOW_DAYS = 5;

/** Statuses after which nothing more happens. */
export const FINAL_STATUSES = ['Refund Completed', 'Return Rejected', 'Exchange Completed', 'Exchange Rejected'];

export const isRejected = (status: string) => status.endsWith('Rejected');
export const isFinished = (status: string) => FINAL_STATUSES.includes(status);

/** Badge colours: green when done, red when rejected, amber while waiting for the store, theme colour otherwise. */
export function returnBadge(status: string): string {
  if (isRejected(status)) return 'bg-red-50 text-red-700';
  if (status === 'Refund Completed' || status === 'Exchange Completed') return 'bg-green-50 text-green-700';
  if (status === 'Return Requested' || status === 'Exchange Requested') return 'bg-amber-50 text-amber-800';
  if (status === 'Refund Initiated') return 'bg-violet-50 text-violet-700';
  if (status === 'Courier Scheduled' || status === 'Product Picked Up') return 'bg-sky-50 text-sky-800';
  return 'bg-blue-50 text-blue-700';
}

/** Where the product is in the courier leg, for lists: booked, collected, delivered back, or not yet booked. */
export function courierStatus(request: Pick<ReturnRequest, 'status' | 'courier' | 'receivedAt' | 'pickedUpAt' | 'flow'>): string {
  if (request.receivedAt) return 'Delivered to warehouse';
  if (request.pickedUpAt) return 'In transit to warehouse';
  if (request.courier) return `Pickup on ${request.courier.pickupDate.split('-').reverse().join('-')}`;
  return isRejected(request.status) ? '—' : 'Not booked';
}

/** Refund progress of a return, for lists. */
export function refundStatus(request: Pick<ReturnRequest, 'type' | 'status' | 'refundInitiatedAt' | 'refundCompletedAt' | 'receivedAt'>): string {
  if (request.type !== 'return') return '—';
  if (request.refundCompletedAt || request.status === 'Refund Completed') return 'Completed';
  if (request.refundInitiatedAt || request.status === 'Refund Initiated') return 'Initiated';
  if (isRejected(request.status)) return 'Not applicable';
  return request.receivedAt ? 'Ready to initiate' : 'After product is received';
}

export function returnLabel(request: Pick<ReturnRequest, 'type'>): string {
  return request.type === 'exchange' ? 'Exchange' : 'Return';
}

/** Action label for a request in My Orders. */
export function trackLabel(request: ReturnRequest): string {
  if (request.type === 'exchange') return 'Track Exchange';
  return ['Refund Initiated', 'Refund Completed'].includes(request.status) ? 'Track Refund' : 'View Return Status';
}

export interface ReturnWindow {
  state: 'not-delivered' | 'open' | 'expired' | 'cancelled';
  deliveredOn?: Date;
  deadline?: Date;
  daysLeft?: number;
}

const startOfDay = (value: Date) => new Date(value).setHours(0, 0, 0, 0);

/**
 * Display copy of the server's rule: five days from the delivery date, counted in whole days.
 * The server decides when a request is submitted; this only chooses which buttons to show.
 */
export function returnWindow(order: Order, now = new Date()): ReturnWindow {
  const status = orderStatus(order);
  if (status === 'Cancelled') return { state: 'cancelled' };
  if (status !== 'Delivered') return { state: 'not-delivered' };
  const deliveredOn = orderProgress(order).at(-1)!.date;
  const deadline = new Date(deliveredOn);
  deadline.setDate(deadline.getDate() + RETURN_WINDOW_DAYS);
  const daysLeft = Math.round((startOfDay(deadline) - startOfDay(now)) / 86_400_000);
  return daysLeft < 0 ? { state: 'expired', deliveredOn, deadline, daysLeft: 0 } : { state: 'open', deliveredOn, deadline, daysLeft };
}

export const daysLeftText = (days: number) => (days === 0 ? 'Last day to return' : `${days} day${days === 1 ? '' : 's'} left`);

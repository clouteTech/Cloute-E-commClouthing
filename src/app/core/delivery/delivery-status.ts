/**
 * Delivery status of every order, kept in this browser's localStorage. The admin's Order Management writes it,
 * and the customer's Track Order, My Orders and My Account read it: the same record on both sides.
 * Frontend only: nothing here calls an API. Other open tabs are updated through the browser's storage event.
 */
import { signal } from '@angular/core';
import { readStorage, writeStorage } from '../utils/storage';

export const DELIVERY_STAGES = ['Order Placed', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'] as const;
export type DeliveryStage = (typeof DELIVERY_STAGES)[number];
export type DeliveryStatus = DeliveryStage | 'Cancelled';
export const DELIVERY_STATUSES: readonly DeliveryStatus[] = [...DELIVERY_STAGES, 'Cancelled'];
/** The statuses Order Management can apply to many orders at once. */
export const BULK_STATUSES = ['Packed', 'Shipped', 'Out for Delivery'] as const satisfies readonly DeliveryStage[];

export const CANCEL_REASONS = [
  'Customer requested cancellation',
  'Item out of stock',
  'Payment not received',
  'Address not serviceable',
  'Suspected fraudulent order',
  'Other',
] as const;

export interface StatusChange {
  status: DeliveryStatus;
  /** ISO date and time. */
  at: string;
  by: string;
  note?: string;
}

export interface Cancellation {
  reason: string;
  at: string;
  by: string;
}

/** One order's delivery: its status now, when that last changed, and every change before it. */
export interface DeliveryRecord {
  status: DeliveryStatus;
  updatedAt: string;
  history: StatusChange[];
  cancellation?: Cancellation;
}

const KEY = 'cloute.delivery.v1';

const isStatus = (value: unknown): value is DeliveryStatus => DELIVERY_STATUSES.includes(value as DeliveryStatus);

/** Browser storage is untrusted: records that are not complete are dropped, not shown half-way. */
function isRecord(value: unknown): value is DeliveryRecord {
  const record = value as DeliveryRecord;
  return (
    !!record && isStatus(record.status) && typeof record.updatedAt === 'string' && Array.isArray(record.history) &&
    record.history.every((change) => isStatus(change?.status) && typeof change.at === 'string')
  );
}

function read(): Record<string, DeliveryRecord> {
  const saved = readStorage(KEY);
  if (!saved || typeof saved !== 'object') return {};
  return Object.fromEntries(Object.entries(saved as Record<string, unknown>).filter(([, record]) => isRecord(record))) as Record<string, DeliveryRecord>;
}

const records = signal<Record<string, DeliveryRecord>>(read());

if (typeof window !== 'undefined') {
  // Another tab (the admin console next to the storefront) changed a status: show it here without a reload.
  window.addEventListener('storage', (event) => {
    if (event.key === KEY || event.key === null) records.set(read());
  });
}

/** Saved records by order id. Reading it inside a computed() makes that computed follow every change. */
export const deliveryRecords = records.asReadonly();

export function savedDelivery(orderId: string): DeliveryRecord | undefined {
  return records()[orderId];
}

const stageIndex = (status: DeliveryStatus) => DELIVERY_STAGES.indexOf(status as DeliveryStage);

/** The stage that follows, or null for Delivered and Cancelled. */
export function nextStage(status: DeliveryStatus): DeliveryStage | null {
  if (status === 'Cancelled') return null;
  return DELIVERY_STAGES[stageIndex(status) + 1] ?? null;
}

/**
 * Business rule: an order moves forward one stage at a time, and can be cancelled until it is delivered.
 * Delivered and Cancelled are final. Returns why a change is not allowed, or null when it is.
 */
export function transitionError(from: DeliveryStatus, to: DeliveryStatus): string | null {
  if (from === 'Cancelled') return 'Cancelled orders cannot be updated.';
  if (from === 'Delivered') return 'Delivered orders cannot be changed.';
  if (from === to) return `The order is already ${to}.`;
  if (to === 'Cancelled') return null;
  const gap = stageIndex(to) - stageIndex(from);
  if (gap < 0) return `An order cannot go back from ${from} to ${to}.`;
  if (gap > 1) return `The order must be ${DELIVERY_STAGES[stageIndex(to) - 1]} before it is ${to}.`;
  return null;
}

export const canMoveTo = (from: DeliveryStatus, to: DeliveryStatus) => transitionError(from, to) === null;

/** A record with the change applied. The caller has checked the transition. */
export function withStatus(record: DeliveryRecord, status: DeliveryStatus, by: string, note?: string, at = new Date().toISOString()): DeliveryRecord {
  const change: StatusChange = { status, at, by, ...(note?.trim() ? { note: note.trim() } : {}) };
  return {
    ...record,
    status,
    updatedAt: at,
    history: [...record.history, change],
    ...(status === 'Cancelled' ? { cancellation: { reason: note?.trim() || 'Cancelled', at, by } } : {}),
  };
}

/** Saves records for many orders in one write. */
export function saveDeliveries(changed: Record<string, DeliveryRecord>): void {
  if (!Object.keys(changed).length) return;
  const next = { ...records(), ...read(), ...changed }; // read() picks up what other tabs saved
  records.set(next);
  writeStorage(KEY, next);
}

/** Forgets the saved records of these orders, so they show their starting status again. */
export function forgetDeliveries(orderIds: Iterable<string>): void {
  const next = { ...records() };
  for (const id of orderIds) delete next[id];
  records.set(next);
  writeStorage(KEY, next);
}

/** Starts tracking a new order at Order Placed. */
export function startDelivery(orderId: string, placedAt: string, by = 'Customer'): void {
  if (records()[orderId]) return;
  saveDeliveries({ [orderId]: { status: 'Order Placed', updatedAt: placedAt, history: [{ status: 'Order Placed', at: placedAt, by }] } });
}

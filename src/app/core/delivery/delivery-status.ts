/**
 * Delivery status of every order, kept in this browser's localStorage. The admin's Order Management writes it,
 * and the customer's Track Order, My Orders and My Account read it: the same record on both sides.
 * Frontend only: nothing here calls an API. Other open tabs are updated through the browser's storage event.
 */
import { signal } from '@angular/core';
import { readStorage, writeStorage } from '../utils/storage';

/** The way to the customer's door, in order. Track Order shows them as a progress line. */
export const DELIVERY_STAGES = ['Order Placed', 'Processing', 'Courier Placed', 'Delivered'] as const;
export type DeliveryStage = (typeof DELIVERY_STAGES)[number];
export type DeliveryStatus = DeliveryStage | 'Cancelled';
/** The five statuses of Order Management: the four stages and Cancelled. */
export const DELIVERY_STATUSES: readonly DeliveryStatus[] = [...DELIVERY_STAGES, 'Cancelled'];
/** The statuses Order Management can apply to many orders at once. */
export const BULK_STATUSES = ['Processing', 'Courier Placed'] as const satisfies readonly DeliveryStage[];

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

/**
 * Statuses saved by earlier versions, as the closest of today's stages. Pending was the order just received;
 * Confirmed and Packed meant the warehouse had started on it; Shipped and Out for Delivery meant a courier had it.
 * Return statuses are kept on the return request itself, so the delivery shows Delivered.
 */
const RENAMED: Record<string, DeliveryStatus> = {
  Pending: 'Order Placed',
  Confirmed: 'Processing',
  Packed: 'Processing',
  Shipped: 'Courier Placed',
  'Out for Delivery': 'Courier Placed',
  'Return Requested': 'Delivered',
  Returned: 'Delivered',
  Refunded: 'Delivered',
};

/** A record saved before a status was renamed, with today's names. Repeats that renaming creates are merged. */
function upgrade(value: unknown): unknown {
  const record = value as DeliveryRecord;
  if (!record || typeof record !== 'object' || !Array.isArray(record.history)) return value;
  const rename = <T extends { status: DeliveryStatus }>(item: T): T => (RENAMED[item?.status] ? { ...item, status: RENAMED[item.status] } : item);
  const history = record.history.map(rename).filter((change, i, all) => i === 0 || change?.status !== all[i - 1]?.status);
  return { ...rename(record), history };
}

function read(): Record<string, DeliveryRecord> {
  const saved = readStorage(KEY);
  if (!saved || typeof saved !== 'object') return {};
  return Object.fromEntries(
    Object.entries(saved as Record<string, unknown>).map(([id, record]) => [id, upgrade(record)]).filter(([, record]) => isRecord(record)),
  ) as Record<string, DeliveryRecord>;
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

/** The next stage, or null for Delivered and Cancelled. */
export function nextStage(status: DeliveryStatus): DeliveryStage | null {
  const index = stageIndex(status);
  return index < 0 ? null : (DELIVERY_STAGES[index + 1] ?? null);
}

/**
 * Business rules: an order moves forward, never back, and may skip stages (Order Placed straight to Courier Placed).
 * It can be cancelled until it is delivered. Delivered and Cancelled are final.
 * Returns why a change is not allowed, or null when it is.
 */
export function transitionError(from: DeliveryStatus, to: DeliveryStatus): string | null {
  if (from === 'Cancelled') return 'Cancelled orders cannot be updated.';
  if (from === 'Delivered') return 'Delivered orders cannot be changed.';
  if (from === to) return `The order is already ${to}.`;
  if (to === 'Cancelled') return null;
  if (stageIndex(to) < stageIndex(from)) return `An order cannot go back from ${from} to ${to}.`;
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

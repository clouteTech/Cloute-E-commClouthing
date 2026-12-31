/**
 * SAMPLE ORDERS, not real sales: about 1,000 orders a day for the last 7 days, for testing Order Management
 * at volume. Generated once in this browser and kept in localStorage in a compact form; their delivery status
 * changes are saved by delivery-status.ts like any other order's. Frontend only: no API is called.
 */
import { PRODUCTS } from '../data/products.data';
import { Order } from '../models/order.model';
import { Product } from '../models/product.model';
import { readStorage, removeStorage, writeStorage } from '../utils/storage';
import { summarize } from '../utils/pricing';
import { DELIVERY_ZONES } from '../config/delivery-zones';
import { ONLINE_PAYMENTS } from './payment-methods';
import { CANCEL_REASONS, DELIVERY_STAGES, DeliveryRecord, StatusChange, forgetDeliveries } from './delivery-status';

const KEY = 'cloute.orders.sample.v1';
export const SAMPLE_DAYS = 7;
export const ORDERS_PER_DAY = 1000;
export const SAMPLE_PREFIX = 'SO';

/** Before any cancellation or refund: what the payment gateway would have reported. */
export type PaymentResult = 'Paid' | 'Pending' | 'Failed';
const PAYMENT_RESULTS: readonly PaymentResult[] = ['Paid', 'Pending', 'Failed'];

/**
 * id, first name, last name, city, product id, quantity, minutes since 1970, payment method, payment result, status.
 * The status is 0 placed, 1 packing, 2 shipped, 3 out for delivery, 4 delivered, 5 cancelled: the numbers saved
 * since the first version, mapped onto today's stages by stageOf().
 */
type Row = [string, number, number, number, string, number, number, number, number, number];

interface Saved {
  version: 1;
  createdAt: string;
  rows: Row[];
}

const FIRST = [
  'Aarav', 'Aditi', 'Ananya', 'Arjun', 'Bhavna', 'Deepa', 'Divya', 'Farhan', 'Gauri', 'Harini', 'Ishaan', 'Jaya', 'Karan', 'Kavya', 'Lakshmi',
  'Meera', 'Nandini', 'Neha', 'Nikhil', 'Pooja', 'Priya', 'Rahul', 'Riya', 'Rohan', 'Sahana', 'Sanjana', 'Shreya', 'Sneha', 'Tanvi', 'Varun',
  'Vidya', 'Yamini', 'Zara', 'Kiran', 'Anjali', 'Swathi', 'Madhu', 'Revathi', 'Keerthi', 'Aishwarya',
];
const LAST = [
  'Sharma', 'Iyer', 'Reddy', 'Nair', 'Patel', 'Menon', 'Gupta', 'Rao', 'Kumar', 'Singh', 'Das', 'Joshi', 'Pillai', 'Shah', 'Verma',
  'Krishnan', 'Bose', 'Mehta', 'Chopra', 'Naidu', 'Kapoor', 'Agarwal', 'Banerjee', 'Desai', 'Ghosh', 'Hegde', 'Jain', 'Kulkarni', 'Mishra', 'Murthy',
];
const CITIES: [city: string, state: string, pincode: string][] = [
  ['Chennai', 'Tamil Nadu', '600040'], ['Coimbatore', 'Tamil Nadu', '641018'], ['Madurai', 'Tamil Nadu', '625020'], ['Bengaluru', 'Karnataka', '560038'],
  ['Mysuru', 'Karnataka', '570009'], ['Hyderabad', 'Telangana', '500034'], ['Kochi', 'Kerala', '682016'], ['Thiruvananthapuram', 'Kerala', '695014'],
  ['Mumbai', 'Maharashtra', '400050'], ['Pune', 'Maharashtra', '411004'], ['New Delhi', 'Delhi', '110017'], ['Kolkata', 'West Bengal', '700019'],
  ['Ahmedabad', 'Gujarat', '380015'], ['Jaipur', 'Rajasthan', '302001'], ['Lucknow', 'Uttar Pradesh', '226010'], ['Chandigarh', 'Chandigarh', '160017'],
];
/** Sample cities in the nearby delivery zone (Bengaluru and Chennai). */
const NEARBY_CITIES = new Set(['Bengaluru', 'Chennai']);
/** Delivery days the sample orders were generated with (they predate the Pincode Master's per-pincode days). */
const SAMPLE_DELIVERY_DAYS = { nearby: 3, distant: 7 } as const;
const STREETS = ['MG Road', 'Anna Nagar 2nd Street', 'Gandhi Street', 'Lake View Road', 'Temple Road', 'Park Avenue', 'Station Road', 'Market Street'];

/** Small seeded generator, so the same browser always rebuilds the same set. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks an index by weights. */
function pick(rand: () => number, weights: readonly number[]): number {
  let r = rand() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) if ((r -= weights[i]) < 0) return i;
  return weights.length - 1;
}

/** Weights for saved statuses 0–5 (see Row) by the order's age in hours. */
function statusWeights(hours: number): number[] {
  if (hours < 4) return [85, 12, 0, 0, 0, 3];
  if (hours < 24) return [30, 45, 20, 0, 0, 5];
  if (hours < 48) return [0, 10, 45, 30, 10, 5];
  if (hours < 72) return [0, 0, 15, 20, 60, 5];
  return [0, 0, 0, 2, 93, 5];
}

const pad = (value: number, size = 2) => String(value).padStart(size, '0');

function generate(now = new Date()): Saved {
  const rand = random(20261228);
  const rows: Row[] = [];
  const products = PRODUCTS.filter((p) => p.price > 0);
  for (let back = SAMPLE_DAYS - 1; back >= 0; back--) {
    const day = new Date(now);
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - back);
    const end = back === 0 ? now.getTime() : day.getTime() + 86_400_000;
    const count = ORDERS_PER_DAY + Math.round((rand() - 0.5) * 80);
    const times = Array.from({ length: count }, () => day.getTime() + rand() * (end - day.getTime())).sort((a, b) => a - b);
    const prefix = `${SAMPLE_PREFIX}${pad(day.getFullYear() % 100)}${pad(day.getMonth() + 1)}${pad(day.getDate())}`;
    times.forEach((time, i) => {
      const hours = (now.getTime() - time) / 3_600_000;
      let status = pick(rand, statusWeights(hours));
      let payment = status === 0 && rand() < 0.08 ? 1 : 0; // Pending: the gateway has not confirmed yet
      if (rand() < 0.01) [status, payment] = [5, 2]; // Failed payments are cancelled
      rows.push([
        `${prefix}${pad(i + 1, 4)}`,
        Math.floor(rand() * FIRST.length),
        Math.floor(rand() * LAST.length),
        Math.floor(rand() * CITIES.length),
        products[Math.floor(rand() * products.length)].id,
        rand() < 0.8 ? 1 : rand() < 0.8 ? 2 : 3,
        Math.floor(time / 60_000),
        Math.floor(rand() * ONLINE_PAYMENTS.length),
        payment,
        status,
      ]);
    });
  }
  return { version: 1, createdAt: now.toISOString(), rows: rows.reverse() };
}

function isRow(row: unknown): row is Row {
  return Array.isArray(row) && row.length === 10 && typeof row[0] === 'string' && typeof row[4] === 'string' && row.slice(5).every(Number.isFinite);
}

function load(): Saved {
  const saved = readStorage(KEY) as Saved | null;
  if (saved?.version === 1 && Array.isArray(saved.rows) && saved.rows.length) return { ...saved, rows: saved.rows.filter(isRow) };
  const fresh = generate();
  writeStorage(KEY, fresh);
  return fresh;
}

/** The hours after the order at which each of DELIVERY_STAGES is normally reached. */
const STAGE_HOURS = [0, 6, 20, 60];
const STAFF = 'Warehouse team';

/** Index in DELIVERY_STAGES of a saved status 0–4 (placed, packing, shipped, out for delivery, delivered). */
function stageOf(saved: number): number {
  return [0, 1, 2, 2, 3][saved] ?? 0; // shipped and out for delivery are both Courier Placed
}

/** The delivery record a sample order starts with: every stage up to its status, at plausible times. */
function startingRecord(row: Row, placed: number, now: number): DeliveryRecord {
  const cancelled = row[9] === 5;
  // A cancelled order was cancelled before it shipped.
  const reached = cancelled ? stageOf(row[0].charCodeAt(row[0].length - 1) % 3 === 0 ? 1 : 0) : stageOf(row[9]);
  const age = Math.max(1, (now - placed) / 3_600_000);
  const scale = Math.min(1, (age * 0.9) / Math.max(1, STAGE_HOURS[reached] + (cancelled ? 2 : 0)));
  const at = (hours: number) => new Date(placed + hours * scale * 3_600_000).toISOString();
  const history: StatusChange[] = DELIVERY_STAGES.slice(0, reached + 1).map((stage, i) => ({ status: stage, at: at(STAGE_HOURS[i]), by: i === 0 ? 'Customer' : STAFF }));
  if (!cancelled) return { status: DELIVERY_STAGES[reached], updatedAt: history.at(-1)!.at, history };
  const failed = row[8] === 2;
  const reason = failed ? 'Payment not received' : CANCEL_REASONS[row[1] % (CANCEL_REASONS.length - 1)];
  const cancelledAt = at(STAGE_HOURS[reached] + 2);
  const by = reason === 'Customer requested cancellation' ? 'Customer' : 'Admin';
  history.push({ status: 'Cancelled', at: cancelledAt, by, note: reason });
  return { status: 'Cancelled', updatedAt: cancelledAt, history, cancellation: { reason, at: cancelledAt, by } };
}

const productsById = new Map<string, Product>(PRODUCTS.map((p) => [p.id, p]));
const results = new Map<string, PaymentResult>();

function toOrder(row: Row, now: number): Order {
  const [id, first, last, cityIndex, productId, quantity, minutes, method, payment] = row;
  const product = productsById.get(productId) ?? PRODUCTS[0];
  const [city, state, pincode] = CITIES[cityIndex % CITIES.length];
  const placed = minutes * 60_000;
  const net = product.price * quantity;
  // Charged once per order, by delivery zone, exactly like a real order (core/config/delivery-zones.ts).
  const zoneName = NEARBY_CITIES.has(city) ? 'nearby' : 'distant';
  const zone = DELIVERY_ZONES[zoneName];
  const lines = [{ key: product.id, product, quantity, total: net }];
  results.set(id, PAYMENT_RESULTS[payment] ?? 'Paid');
  return {
    id,
    placedAt: new Date(placed).toISOString(),
    lines,
    summary: summarize(lines, zone.charge),
    address: {
      id: '', label: 'Home', name: `${FIRST[first % FIRST.length]} ${LAST[last % LAST.length]}`,
      line: `${(minutes % 180) + 1}, ${STREETS[minutes % STREETS.length]}`, city, state, pincode,
      phone: `9${pad((minutes * 7919) % 1_000_000_000, 9)}`,
    },
    payment: ONLINE_PAYMENTS[method % ONLINE_PAYMENTS.length],
    delivery: { pincode, distanceKm: 0, days: SAMPLE_DELIVERY_DAYS[zoneName] },
    tracking: startingRecord(row, placed, now),
  };
}

/** Not a signal: it is first read inside computed() values, which may not write signals. Reset bumps a version instead. */
let cache: { orders: readonly Order[]; byId: Map<string, Order> } | null = null;

function loaded() {
  if (!cache) {
    const saved = load();
    const now = Date.parse(saved.createdAt) || Date.now(); // the statuses were chosen for this moment
    const orders = saved.rows.map((row) => toOrder(row, now));
    cache = { orders, byId: new Map(orders.map((o) => [o.id, o])) };
  }
  return cache;
}

/** All sample orders, newest first. Built on first use. */
export function sampleOrders(): readonly Order[] {
  return loaded().orders;
}

export const isSampleOrder = (id: string) => /^SO\d{10}$/.test(id);

export function findSampleOrder(id: string): Order | undefined {
  return isSampleOrder(id) ? loaded().byId.get(id) : undefined;
}

/** The sample order's payment before any cancellation or refund. */
export function samplePaymentResult(id: string): PaymentResult | undefined {
  return results.get(id);
}

/** Builds a fresh set dated up to today and forgets every status change made to the old one. */
export function resetSampleOrders(): void {
  const old = sampleOrders().map((o) => o.id);
  removeStorage(KEY);
  forgetDeliveries(old);
  results.clear();
  cache = null;
  loaded();
}

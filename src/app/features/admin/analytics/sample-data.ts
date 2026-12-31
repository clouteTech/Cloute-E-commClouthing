/**
 * SAMPLE DATA, not real sales. Used while there is no analytics API.
 * Deterministic: the same figures appear on every load. December 2026 matches the design reference.
 */
import { Product } from '../../../core/models/product.model';
import { DailyRecord, ORDER_BUCKETS, OrderBucket, SampleOrder } from './analytics.models';
import { addDays, endOfMonth, fromKey, toKey } from './date.utils';

export const SAMPLE_PRODUCTS = [
  { id: 'sample-saree', name: 'Traditional Silk Saree', category: 'Sarees', price: 4499, decemberUnits: 248 },
  { id: 'sample-necklace', name: 'Traditional Necklace Set', category: "Women's Jewellery", price: 1899, decemberUnits: 231 },
  { id: 'sample-kurta', name: 'Embroidered Kurta Set', category: 'Kurtas & Kurta Sets', price: 2799, decemberUnits: 196 },
  { id: 'sample-gown', name: 'Designer Evening Gown', category: 'Dresses & Gowns', price: 5999, decemberUnits: 174 },
  { id: 'sample-cardigan', name: 'Long Hooded Knit Cardigan', category: 'Winter Wear', price: 3299, decemberUnits: 112 },
] as const;

export const SAMPLE_CATEGORIES = ['Dresses & Gowns', 'Sarees', 'Kurtas & Kurta Sets', 'Winter Wear', 'Casual Outfits', "Women's Jewellery"] as const;
/** December 2026 revenue per category. Adds up to 38,42,600. */
const CATEGORY_WEIGHTS = [1_000_000, 946_400, 590_000, 486_200, 420_000, 400_000];
const STATUS_WEIGHTS = [6289, 1237, 495, 225];

/** December 2026, day by day: revenue in thousands of rupees, and order counts. */
const DECEMBER_REVENUE = [103, 120, 150, 135, 148, 160, 140, 160, 170, 265, 133, 135, 110, 145, 75, 68, 118, 108, 85, 78, 52, 120, 88, 66, 85, 100, 100, 142, 152, 192, 180];
const DECEMBER_ORDERS = [48, 70, 102, 68, 85, 108, 72, 98, 115, 185, 88, 100, 60, 95, 65, 35, 78, 88, 45, 52, 52, 72, 62, 64, 50, 72, 48, 85, 106, 104, 128];

/**
 * September to December 2026 match the design's Order Statistics:
 * 8,246 orders = 6,289 delivered, 1,237 with the courier, 495 processing, 225 cancelled.
 */
const Q_ORDERS: Record<number, number> = { 32: 1831, 33: 1920, 34: 2077 };
/** The same totals without December, for September to November. */
const Q_STATUS = [4445, 874, 350, 159];

/** The newest orders, exactly as listed in the design. */
const DESIGN_ORDERS: { name: string; product: string; total: number; status: OrderBucket }[] = [
  { name: 'Sofia Rivera', product: 'Designer Evening Gown', total: 5999, status: 'Cancelled' },
  { name: 'Noah Kim', product: 'Traditional Necklace Set', total: 1899, status: 'Delivered' },
  { name: 'Maya Patel', product: 'Embroidered Kurta Set', total: 2799, status: 'Processing' },
  { name: 'Ethan Brooks', product: 'Long Hooded Knit Cardigan', total: 3299, status: 'Courier Placed' },
  { name: 'Olivia Bennett', product: 'Traditional Silk Saree', total: 4499, status: 'Delivered' },
];
const LAST_DAY = '2026-12-31';
/** Order numbers run from 1 here, so the newest sample order is CL-8246. */
const NUMBERING_START = '2026-09-01';

const FIRST_YEAR = 2024;
const MONTHS = 36;

/** Small seeded generator, so sample figures never change between visits. */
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

/** Splits a whole number by weights so that the parts add up to it exactly. */
function split(total: number, weights: readonly number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  let running = 0;
  let given = 0;
  return weights.map((weight) => {
    running += weight;
    const upTo = Math.round((total * running) / sum);
    const part = upTo - given;
    given = upTo;
    return part;
  });
}

/** Like split, with one position fixed to an exact value. */
function splitPinned(total: number, weights: readonly number[], index: number, value: number): number[] {
  const rest = split(total - value, weights.filter((_, i) => i !== index));
  rest.splice(index, 0, value);
  return rest;
}

interface MonthTotals {
  revenue: number;
  orders: number;
}

/** index 35 is December 2026, 34 November 2026, and so on back to January 2024. */
function monthTotals(index: number): MonthTotals {
  if (index === MONTHS - 1) return { revenue: 3_842_600, orders: 2418 };
  const back = MONTHS - 2 - index;
  const wave = 1 + (back ? 0.06 * Math.sin(back * 1.7) : 0);
  const trend = Math.pow(0.975, back) * wave;
  return { revenue: Math.round((3_240_000 * trend) / 100) * 100, orders: Q_ORDERS[index] ?? Math.round(2077 * trend) };
}

function buildMonth(index: number): DailyRecord[] {
  const year = FIRST_YEAR + Math.floor(index / 12);
  const month = index % 12;
  const first = toKey(new Date(year, month, 1));
  const length = fromKey(endOfMonth(first)).getDate();
  const isDecember = index === MONTHS - 1;
  const next = random(index + 1);
  const { revenue, orders } = monthTotals(index);

  const weights = Array.from({ length }, (_, day) => {
    const weekend = new Date(year, month, day + 1).getDay() % 6 === 0 ? 1.25 : 1;
    return (0.6 + next() * 0.8) * weekend;
  });
  const dailyRevenue = isDecember ? splitPinned(revenue, DECEMBER_REVENUE, 9, 265_000) : split(revenue, weights);
  const dailyOrders = isDecember ? splitPinned(orders, DECEMBER_ORDERS, 9, 185) : split(orders, weights);

  // Running totals, so that monthly category, product and status figures come out exact.
  const scale = orders / 2418;
  const units = SAMPLE_PRODUCTS.map((p) => split(Math.round(p.decemberUnits * scale), dailyOrders));
  const categoryWeights = CATEGORY_WEIGHTS.map((w) => (isDecember ? w : w * (0.9 + next() * 0.2)));
  const categoryMonth = split(revenue, categoryWeights);
  const categoryDays = categoryMonth.slice(0, -1).map((total) => split(total, dailyRevenue));
  let statusMonth = split(orders, STATUS_WEIGHTS);
  if (index in Q_ORDERS) {
    const months = Object.values(Q_ORDERS);
    const position = Object.keys(Q_ORDERS).indexOf(String(index));
    const head = Q_STATUS.slice(0, -1).map((total) => split(total, months)[position]);
    statusMonth = [...head, orders - head.reduce((a, b) => a + b, 0)];
  }
  const statusDays = statusMonth.slice(0, -1).map((total) => split(total, dailyOrders));

  return Array.from({ length }, (_, day) => {
    const categories = categoryDays.map((days) => days[day]);
    categories.push(dailyRevenue[day] - categories.reduce((a, b) => a + b, 0));
    const counts = statusDays.map((days) => days[day]);
    counts.push(dailyOrders[day] - counts.reduce((a, b) => a + b, 0));
    return {
      date: addDays(first, day),
      revenue: dailyRevenue[day],
      orders: dailyOrders[day],
      status: Object.fromEntries(ORDER_BUCKETS.map((b, i) => [b, counts[i]])) as Record<OrderBucket, number>,
      categories: Object.fromEntries(SAMPLE_CATEGORIES.map((c, i) => [c, categories[i]])),
      products: Object.fromEntries(
        SAMPLE_PRODUCTS.map((p, i) => [p.name, { units: units[i][day], revenue: units[i][day] * p.price }]),
      ),
    };
  });
}

let cache: DailyRecord[] | undefined;

export function sampleDays(): DailyRecord[] {
  return (cache ??= Array.from({ length: MONTHS }, (_, i) => buildMonth(i)).flat());
}

/** Total registered users and listed products on a given day. */
export function sampleSnapshot(date: string): { users: number; products: number } | null {
  if (date < `${FIRST_YEAR}-01-01`) return null;
  const { year, month, day, length } = parts(date);
  const index = (year - FIRST_YEAR) * 12 + month;
  const monthEnd = (i: number, december: number, november: number, rate: number) =>
    i >= MONTHS - 1 ? december : november * Math.pow(rate, MONTHS - 2 - i);
  const between = (december: number, november: number, rate: number) => {
    const start = monthEnd(index - 1, december, november, rate);
    const end = monthEnd(index, december, november, rate);
    return Math.round(start + ((end - start) * day) / length);
  };
  return { users: between(1500, 1330, 0.96), products: between(3842, 3551, 0.975) };
}

function parts(date: string) {
  const d = fromKey(date);
  return { year: d.getFullYear(), month: d.getMonth(), day: d.getDate(), length: fromKey(endOfMonth(date)).getDate() };
}

/** Sample customers. Mobile numbers and emails are made up; the domain is reserved for examples. */
const CUSTOMER_ROWS: [name: string, mobile: string, city: string, state: string, pincode: string, line: string][] = [
  ['Olivia Bennett', '9845012301', 'Bengaluru', 'Karnataka', '560038', '12, 4th Cross, Indiranagar'],
  ['Ethan Brooks', '9840012302', 'Chennai', 'Tamil Nadu', '600040', '7, 2nd Avenue, Anna Nagar'],
  ['Maya Patel', '9825012303', 'Ahmedabad', 'Gujarat', '380015', '22, Satellite Road'],
  ['Noah Kim', '9819012304', 'Mumbai', 'Maharashtra', '400050', '5, Hill Road, Bandra West'],
  ['Sofia Rivera', '9811012305', 'New Delhi', 'Delhi', '110024', 'B-14, Lajpat Nagar II'],
  ['Ananya Patel', '9876543210', 'Pune', 'Maharashtra', '411001', '18, MG Road, Camp'],
  ['Arjun Mehta', '9822045678', 'Jaipur', 'Rajasthan', '302001', '9, MI Road'],
  ['Sneha Reddy', '9988776655', 'Hyderabad', 'Telangana', '500034', '3, Road No. 10, Banjara Hills'],
  ['Karan Shah', '9765432109', 'Surat', 'Gujarat', '395007', '41, Vesu Main Road'],
  ['Kavya Menon', '9900123456', 'Kochi', 'Kerala', '682016', '6, MG Road, Ernakulam'],
  ['Rohan Das', '9830065432', 'Kolkata', 'West Bengal', '700019', '11, Ballygunge Place'],
  ['Ishita Gupta', '9741055667', 'Bengaluru', 'Karnataka', '560095', '27, 5th Block, Koramangala'],
  ['Vikram Singh', '9810177889', 'Chandigarh', 'Chandigarh', '160017', '204, Sector 17'],
  ['Liam Carter', '9845098765', 'Mysuru', 'Karnataka', '570009', '15, Kalidasa Road'],
  ['Aisha Khan', '9884011223', 'Chennai', 'Tamil Nadu', '600017', '8, Usman Road, T. Nagar'],
  ['Dev Nair', '9946012345', 'Thiruvananthapuram', 'Kerala', '695010', '2, Kowdiar Gardens'],
];
const CUSTOMERS = CUSTOMER_ROWS.map(([name]) => name);
const customerAddress = (name: string) => {
  const [, phone, city, state, pincode, line] = CUSTOMER_ROWS.find((row) => row[0] === name)!;
  return { id: 'sample', name, label: 'Home', line, city, state, pincode, phone, email: `${name.toLowerCase().replace(/\s+/g, '.')}@example.com` };
};

const ITEMS: readonly { name: string; price: number }[] = [
  ...SAMPLE_PRODUCTS,
  { name: 'Everyday Casual Outfit', price: 2199 },
];

const PAYMENTS = ['UPI', 'Credit/Debit Card', 'Net Banking'];

function sampleProduct(name: string, price: number): Product {
  return { id: `sample-${name}`, name, category: 'dresses-gowns', image: '', description: '', price, originalPrice: price, rating: 0, reviews: 0, trending: false };
}

const orderCache = new Map<string, SampleOrder[]>();

/** The individual orders behind one day's totals: same count, same status mix, same revenue. */
export function sampleOrdersFor(record: DailyRecord): SampleOrder[] {
  const cached = orderCache.get(record.date);
  if (cached) return cached;

  const numberingStarted = record.date >= NUMBERING_START;
  let number = 0;
  for (const day of sampleDays()) {
    if (day.date >= record.date) break;
    if (!numberingStarted || day.date >= NUMBERING_START) number += day.orders;
  }

  const next = random(Number(record.date.replaceAll('-', '')));
  const statuses = ORDER_BUCKETS.flatMap((b) => Array<OrderBucket>(record.status[b]).fill(b));
  for (let i = statuses.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [statuses[i], statuses[j]] = [statuses[j], statuses[i]];
  }

  // On the last day, move the design's statuses to the end without changing the day's counts.
  const fixed = record.date === LAST_DAY ? DESIGN_ORDERS : [];
  const start = statuses.length - fixed.length;
  fixed.forEach((order, k) => {
    const at = start + k;
    const from = statuses.findIndex((s, i) => s === order.status && (i < start || i >= at));
    [statuses[at], statuses[from]] = [statuses[from], statuses[at]];
  });

  // Everything else shares what is left, so the day's revenue stays exact.
  const fixedRevenue = fixed.reduce((sum, o) => sum + (o.status === 'Cancelled' ? 0 : o.total), 0);
  const live = statuses.slice(0, start).filter((s) => s !== 'Cancelled').length;
  const amounts = split(record.revenue - fixedRevenue, Array.from({ length: live }, () => 0.3 + next() * 1.4));
  const date = fromKey(record.date);
  let used = 0;

  const orders = statuses.map((status, i): SampleOrder => {
    const design = i >= start ? fixed[i - start] : undefined;
    const total = design?.total ?? (status === 'Cancelled' ? 499 + Math.floor(next() * 3500) : amounts[used++]);
    const name = design?.name ?? CUSTOMERS[Math.floor(next() * CUSTOMERS.length)];
    // The main item of the basket never costs more than the basket.
    const affordable = ITEMS.filter((item) => item.price <= total);
    const items = affordable.length ? affordable : ITEMS.slice(-1);
    const product = sampleProduct(design?.product ?? items[Math.floor(next() * items.length)].name, total);
    const minute = Math.floor(((i + 1) / (statuses.length + 1)) * 1440);
    const serial = String(number + i + 1).padStart(4, '0');
    return {
      id: numberingStarted ? `CL-${serial}` : `CL-A${serial}`,
      placedAt: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, minute).toISOString(),
      lines: [{ key: product.id, product, quantity: 1, total }],
      summary: { subtotal: total, discount: 0, delivery: 0, total },
      address: customerAddress(name),
      payment: PAYMENTS[Math.floor(next() * PAYMENTS.length)],
      sampleStatus: status,
    };
  });
  orderCache.set(record.date, orders);
  return orders;
}

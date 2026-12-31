/**
 * Demo mode: return, refund and exchange requests kept in the browser's demo database. Customers request them from
 * My Orders; administrators work them through Return & Refund Management. The API is the same as server/src/routes/returns.js.
 *
 * Return:   Return Requested → Return Approved → Courier Scheduled → Product Picked Up → Product Received → Refund Initiated → Refund Completed
 * Exchange: Exchange Requested → Exchange Approved → Courier Scheduled → Product Picked Up → Product Received → Replacement Processing → Replacement Shipped → Exchange Completed
 * Rejection is possible until the courier has picked the product up. A refund can only start once the product is received.
 */
import { readReturnPhotos, saveReturnPhotos } from '../data/return-image-store';
import { Warehouse } from '../delivery/pincode-directory';
import { availableFor } from '../inventory/size-stock';
import { Order } from '../models/order.model';
import { summarize } from '../utils/pricing';
import { returnWindow, RETURN_WINDOW_DAYS } from '../utils/return-status';
import { DemoRecord } from './demo-admin';

export const RETURN_FLOW = ['Return Requested', 'Return Approved', 'Courier Scheduled', 'Product Picked Up', 'Product Received', 'Refund Initiated', 'Refund Completed'];
export const EXCHANGE_FLOW = ['Exchange Requested', 'Exchange Approved', 'Courier Scheduled', 'Product Picked Up', 'Product Received', 'Replacement Processing', 'Replacement Shipped', 'Exchange Completed'];
const REJECTED = { return: 'Return Rejected', exchange: 'Exchange Rejected' } as const;
const GROUPS: Record<string, string[]> = {
  pending: ['Return Requested', 'Exchange Requested'],
  approved: ['Return Approved', 'Exchange Approved', 'Courier Scheduled', 'Product Picked Up', 'Product Received', 'Replacement Processing', 'Replacement Shipped'],
  rejected: ['Return Rejected', 'Exchange Rejected'],
  refund: ['Refund Initiated'],
  completed: ['Refund Completed', 'Exchange Completed'],
  /** With the courier: booked or on its way back. */
  courier: ['Courier Scheduled', 'Product Picked Up'],
};
/** Names used by earlier versions, mapped to today's. */
const RENAMED: Record<string, string> = {
  'Refund Requested': 'Return Requested',
  'Refund Rejected': 'Return Rejected',
  'Refund Processing': 'Refund Initiated',
  'Product Pickup Scheduled': 'Courier Scheduled',
  'Pickup Scheduled': 'Courier Scheduled',
};
const REASONS = ['Product damaged', 'Wrong product received', 'Product defective', 'Size or fit issue', 'Product not as described', 'Missing accessories', 'Other'];
const MAX_PHOTOS = 3;
const MAX_PHOTO_CHARS = 1_500_000;
const PHOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_PICKUP_DAYS = 14;

/** What the customer is told when a request reaches a status. */
const CUSTOMER_MESSAGES: Record<string, string> = {
  'Return Requested': 'We have received your return request. Our team will review it shortly.',
  'Return Approved': 'Your return has been approved. We will book a courier to collect it.',
  'Courier Scheduled': 'A courier pickup is booked for your return. Keep the item and its packaging ready.',
  'Product Picked Up': 'The courier has collected your product.',
  'Product Received': 'Your returned product has reached our warehouse and has been checked.',
  'Refund Initiated': 'Your refund has been initiated to your original payment method.',
  'Refund Completed': 'Your refund has been completed.',
  'Return Rejected': 'Your return request was rejected.',
  'Exchange Requested': 'We have received your exchange request. Our team will review it shortly.',
  'Exchange Approved': 'Your exchange has been approved. We will book a courier to collect the product.',
  'Replacement Processing': 'Your replacement is being prepared.',
  'Replacement Shipped': 'Your replacement has been shipped.',
  'Exchange Completed': 'Your exchange is complete.',
  'Exchange Rejected': 'Your exchange request was rejected.',
};

type Kind = 'return' | 'exchange';

interface DemoReturnEvent {
  status: string;
  note: string;
  at: string;
  byName: string;
  byRole: 'customer' | 'admin';
}

export interface DemoReturn {
  id: string;
  /** Owner key of the order in the demo database (the customer's account id). */
  customerKey: string;
  orderId: string;
  lineKey: string;
  product: { productId: string; name: string; image: string; price: number; quantity: number; size?: string; color?: string };
  type: Kind;
  reason: string;
  note: string;
  /** Number of photos saved in IndexedDB (return-image-store). */
  photoCount: number;
  refundAmount: number;
  refundMethod: string;
  refundReference: string;
  exchange?: { size?: string; color?: string };
  status: string;
  rejectionReason: string;
  deliveredOn: string;
  deadlineOn: string;
  createdAt: string;
  updatedAt: string;
  customer: { id: string; name: string; email: string; mobile: string };
  order: { id: string; placedAt: string; payment: string; total: number; address: Order['address'] };
  warehouse?: { id: string; name: string; city: string };
  courier?: { partner: string; trackingNumber: string; pickupDate: string; scheduledAt: string };
  pickedUpAt?: string;
  receivedAt?: string;
  refundInitiatedAt?: string;
  refundCompletedAt?: string;
  events: DemoReturnEvent[];
}

interface DemoNotification {
  id: number;
  audience: 'admin' | 'customer';
  userKey: string | null;
  requestId: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface ReturnsData {
  returns?: DemoReturn[];
  returnNotifications?: DemoNotification[];
  /** Sample requests of earlier versions; removed, so only real customer requests are listed. */
  sampleReturns?: unknown;
}

class ReturnError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}
const refuse = (status: number, message: string): never => {
  throw new ReturnError(status, message);
};

const flowOf = (type: Kind) => (type === 'exchange' ? EXCHANGE_FLOW : RETURN_FLOW);
const isFinal = (type: Kind, status: string) => status === flowOf(type).at(-1) || status === REJECTED[type];

function nextStatuses(type: Kind, status: string): string[] {
  const flow = flowOf(type);
  const at = flow.indexOf(status);
  if (at < 0 || at === flow.length - 1) return [];
  const next = [flow[at + 1]];
  if (at < flow.indexOf('Product Picked Up')) next.push(REJECTED[type]);
  return next;
}

const refundMethod = (payment: string) => `Original payment method (${payment})`;
const istDay = (value: Date | string) => new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const text = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);

/** The list, with older names brought up to date and earlier sample requests removed. */
function requests(db: ReturnsData): DemoReturn[] {
  if ('sampleReturns' in db) delete db.sampleReturns;
  const list = (db.returns ??= []);
  for (const r of list) {
    r.status = RENAMED[r.status] ?? r.status;
    for (const e of r.events) e.status = RENAMED[e.status] ?? e.status;
  }
  return list;
}

function notify(db: ReturnsData, audience: 'admin' | 'customer', userKey: string | null, requestId: string, title: string, message: string): void {
  const list = (db.returnNotifications ??= []);
  const id = Math.max(0, ...list.map((n) => n.id)) + 1;
  list.unshift({ id, audience, userKey, requestId, title, message, read: false, createdAt: new Date().toISOString() });
  if (list.length > 200) list.length = 200;
}

/** The request as the API returns it. Photos are attached only where they are shown (detail pages). */
function toItem(r: DemoReturn) {
  const { order: _order, events: _events, customerKey: _key, photoCount: _count, ...rest } = r;
  return { ...rest, evidence: [] as string[], nextStatuses: nextStatuses(r.type, r.status), flow: flowOf(r.type) };
}

async function toDetail(r: DemoReturn) {
  return {
    ...toItem(r),
    evidence: r.photoCount ? await readReturnPhotos(r.id) : [],
    events: r.events,
    order: r.order,
    eligibilityAtRequest: { deliveredOn: r.deliveredOn, deadlineOn: r.deadlineOn, withinWindow: istDay(r.createdAt) <= r.deadlineOn },
  };
}

/** What an administrator sends with a status change. */
interface Change {
  note?: string;
  reason?: string;
  reference?: string;
  courierPartner?: string;
  trackingNumber?: string;
  pickupDate?: string;
  warehouseId?: string;
  verified?: boolean;
}

function moveTo(db: ReturnsData, r: DemoReturn, status: string, adminName: string, change: Change, warehouses: readonly Warehouse[]): void {
  if (isFinal(r.type, r.status)) refuse(409, `This request is already "${r.status}".`);
  if (!nextStatuses(r.type, r.status).includes(status)) refuse(409, `A request at "${r.status}" cannot move to "${status}".`);
  const now = new Date().toISOString();
  let note = text(change.note, 300);

  if (status === REJECTED[r.type]) {
    const reason = text(change.reason, 300);
    if (!reason) refuse(400, 'Enter a reason for the rejection.');
    r.rejectionReason = reason;
    note = reason;
  }
  if (status === 'Courier Scheduled') {
    const partner = text(change.courierPartner, 60);
    const tracking = text(change.trackingNumber, 40);
    const date = text(change.pickupDate, 10);
    const today = istDay(new Date());
    const latest = istDay(new Date(Date.now() + MAX_PICKUP_DAYS * 86_400_000));
    if (!partner) refuse(400, 'Enter the courier partner.');
    if (!/^[A-Za-z0-9-]{4,40}$/.test(tracking)) refuse(400, 'Enter the courier tracking (AWB) number: 4 to 40 letters, digits or hyphens.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today || date > latest) refuse(400, `Choose a pickup date from today to ${MAX_PICKUP_DAYS} days ahead.`);
    const warehouse = warehouses.find((w) => w.id === (change.warehouseId || r.warehouse?.id)) ?? refuse(400, 'Choose the warehouse the product goes back to.');
    if (warehouse.status !== 'active') refuse(400, `${warehouse.name} is inactive. Choose an active warehouse.`);
    r.warehouse = { id: warehouse.id, name: warehouse.name, city: warehouse.city };
    r.courier = { partner, trackingNumber: tracking.toUpperCase(), pickupDate: date, scheduledAt: now };
    note = `${partner}, AWB ${tracking.toUpperCase()}, pickup on ${date}, back to ${warehouse.name}${note ? `. ${note}` : ''}`;
  }
  if (status === 'Product Picked Up') r.pickedUpAt = now;
  if (status === 'Product Received') {
    if (change.verified !== true) refuse(400, `Confirm that the product was received at ${r.warehouse?.name ?? 'the warehouse'} and checked.`);
    r.receivedAt = now;
    note = `Received at ${r.warehouse?.name ?? 'the warehouse'} and checked${note ? `: ${note}` : '.'}`;
  }
  if (status === 'Refund Initiated') {
    // The flow already requires it; checked again so a refund can never start for a product not received.
    if (!r.receivedAt) refuse(409, 'The refund can only be initiated after the product is received at the warehouse.');
    r.refundInitiatedAt = now;
    note = `₹${r.refundAmount.toLocaleString('en-IN')} to ${r.refundMethod}${note ? `. ${note}` : ''}`;
  }
  if (status === 'Refund Completed') {
    const reference = text(change.reference, 80);
    if (!reference) refuse(400, 'Enter the refund reference (UTR / transaction ID).');
    r.refundReference = reference;
    r.refundCompletedAt = now;
    note = `Reference ${reference}`;
  }

  r.status = status;
  r.updatedAt = now;
  r.events.push({ status, note, at: now, byName: adminName, byRole: 'admin' });
  const rejected = status === REJECTED[r.type];
  notify(db, 'customer', r.customerKey, r.id, status, `${CUSTOMER_MESSAGES[status]} (${r.product.name}, order #${r.orderId})${rejected ? ` Reason: ${r.rejectionReason}` : ''}`);
}

// ---- Admin console ----

/**
 * Answers /admin/returns requests. Returns undefined for any other path.
 * Throws a ReturnError, turned into an HTTP error by the caller, for a refused change.
 */
export async function handleReturns(
  db: ReturnsData,
  method: string,
  path: string,
  query: URLSearchParams,
  body: Record<string, any>,
  adminName: string,
  warehouses: readonly Warehouse[],
): Promise<{ result: unknown } | undefined> {
  if (!path.startsWith('/admin/returns')) return undefined;
  (await import('./demo-sample-returns')).addSampleReturns(db, warehouses);
  const all = requests(db);
  const find = (id: string) => all.find((r) => r.id === id) ?? refuse(404, 'Return request not found.');
  const warehouse = query.get('warehouse') ?? '';
  const list = all.filter((r) => !warehouse || (warehouse === 'none' ? !r.warehouse : r.warehouse?.id === warehouse));

  if (path === '/admin/returns/summary') {
    const inGroup = (name: string) => list.filter((r) => GROUPS[name].includes(r.status)).length;
    const open = (r: DemoReturn) => !isFinal(r.type, r.status);
    return {
      result: {
        total: list.length, pending: inGroup('pending'), approved: inGroup('approved'), rejected: inGroup('rejected'),
        refundProcessing: inGroup('refund'), completed: inGroup('completed'), exchanges: list.filter((r) => r.type === 'exchange').length,
        warehouses: warehouses.map((w) => {
          const mine = all.filter((r) => r.warehouse?.id === w.id);
          return { id: w.id, name: w.name, city: w.city, active: w.status === 'active', total: mine.length, open: mine.filter(open).length };
        }),
        unassigned: all.filter((r) => !r.warehouse).length,
      },
    };
  }

  if (path === '/admin/returns' && method === 'GET') {
    const term = (query.get('q') ?? '').trim().replace(/^#/, '').toLowerCase();
    const type = query.get('type') ?? '';
    const status = query.get('status') ?? '';
    const from = query.get('from') ?? '';
    const to = query.get('to') ?? '';
    const matching = list
      .filter((r) => !term || `${r.orderId} ${r.id} ${r.customer.name} ${r.customer.email} ${r.customer.mobile} ${r.courier?.trackingNumber ?? ''}`.toLowerCase().includes(term))
      .filter((r) => (type === 'return' || type === 'exchange' ? r.type === type : true))
      .filter((r) => (type === 'refund' ? r.type === 'return' && ['Product Received', 'Refund Initiated', 'Refund Completed'].includes(r.status) : true))
      .filter((r) => (GROUPS[status] ? GROUPS[status].includes(r.status) : !status || r.status === status))
      .filter((r) => (!/^\d{4}-\d{2}-\d{2}$/.test(from) || istDay(r.createdAt) >= from) && (!/^\d{4}-\d{2}-\d{2}$/.test(to) || istDay(r.createdAt) <= to))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const pageSize = Math.min(50, Math.max(1, Number(query.get('pageSize')) || 10));
    const page = Math.min(Math.max(1, Number(query.get('page')) || 1), Math.max(1, Math.ceil(matching.length / pageSize)));
    return { result: { items: matching.slice((page - 1) * pageSize, page * pageSize).map(toItem), total: matching.length, page, pageSize } };
  }

  const detail = path.match(/^\/admin\/returns\/([^/]+)$/);
  if (detail && method === 'GET') return { result: await toDetail(find(detail[1])) };

  const action = path.match(/^\/admin\/returns\/([^/]+)\/(approve|reject|status)$/);
  if (action && method === 'POST') {
    const r = find(action[1]);
    const status = action[2] === 'approve' ? (r.type === 'exchange' ? 'Exchange Approved' : 'Return Approved')
      : action[2] === 'reject' ? REJECTED[r.type]
      : String(body['status'] ?? '');
    moveTo(db, r, status, adminName, body as Change, warehouses);
    return { result: await toDetail(r) };
  }
  return undefined;
}

// ---- Customer side and notifications ----

export interface CustomerContext {
  method: string;
  path: string;
  body: Record<string, any>;
  /** The signed-in user; throws when nobody is. */
  user: () => { id: string; name: string; email: string; mobile: string; role: string };
  /** The signed-in customer's orders. */
  orders: () => Order[];
  catalogue: () => Promise<DemoRecord[]>;
}

/** /orders/:id/return-eligibility, /returns, /returns/:id and /notifications. Undefined for any other path. */
export async function handleCustomerReturns(db: ReturnsData, ctx: CustomerContext): Promise<{ result: unknown } | undefined> {
  const { method, path, body } = ctx;

  if (path.startsWith('/notifications')) {
    const user = ctx.user();
    const admin = user.role === 'admin';
    const mine = (db.returnNotifications ?? []).filter((n) => (admin ? n.audience === 'admin' : n.audience === 'customer' && n.userKey === user.id));
    if (path === '/notifications' && method === 'GET') {
      return {
        result: {
          unread: mine.filter((n) => !n.read).length,
          items: mine.slice(0, 30).map(({ id, requestId, title, message, read, createdAt }) => ({ id, requestId, title, message, read, createdAt })),
        },
      };
    }
    if (path === '/notifications/read-all' && method === 'POST') {
      for (const n of mine) n.read = true;
      return { result: null };
    }
    const one = path.match(/^\/notifications\/(\d+)\/read$/);
    if (one && method === 'POST') {
      const n = mine.find((x) => x.id === Number(one[1])) ?? refuse(404, 'Notification not found.');
      n.read = true;
      return { result: null };
    }
    return undefined;
  }

  const eligibility = path.match(/^\/orders\/([^/]+)\/return-eligibility$/);
  const isReturns = path === '/returns' || /^\/returns\/[^/]+$/.test(path);
  if (!eligibility && !isReturns) return undefined;

  const user = ctx.user();
  const all = requests(db);
  const orderOf = (id: string) => ctx.orders().find((o) => o.id === id) ?? refuse(404, 'Order not found.');

  if (eligibility) {
    const order = orderOf(eligibility[1]);
    const window = windowOf(order);
    const catalogue = await ctx.catalogue();
    return {
      result: {
        orderId: order.id,
        windowDays: RETURN_WINDOW_DAYS,
        reasons: REASONS,
        ...window,
        lines: order.lines.map((line) => {
          const existing = all.find((r) => r.orderId === order.id && r.lineKey === line.key);
          const live = catalogue.find((p) => p['id'] === line.product.id);
          return {
            key: line.key,
            productId: line.product.id,
            name: line.product.name,
            image: line.product.image,
            price: line.product.price,
            quantity: line.quantity,
            size: line.size,
            color: line.color,
            total: line.total,
            canRequest: window.eligible && !existing,
            ...(existing ? { existing: { id: existing.id, type: existing.type, status: existing.status } } : {}),
            variants: variantsOf(live),
          };
        }),
      },
    };
  }

  if (path === '/returns' && method === 'GET') {
    return { result: all.filter((r) => r.customerKey === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(toItem) };
  }
  const own = path.match(/^\/returns\/([^/]+)$/);
  if (own && method === 'GET') {
    const r = all.find((x) => x.id === own[1] && x.customerKey === user.id) ?? refuse(404, 'Return request not found.');
    return { result: await toDetail(r) };
  }

  if (path === '/returns' && method === 'POST') {
    const order = orderOf(String(body['orderId'] ?? ''));
    const window = windowOf(order);
    if (!window.eligible) refuse(409, window.message);
    const line = order.lines.find((l) => l.key === body['lineKey']) ?? refuse(400, 'Choose an item from this order.');
    if (all.some((r) => r.orderId === order.id && r.lineKey === line.key)) refuse(409, 'A request already exists for this item.');
    const type: Kind = body['type'] === 'exchange' ? 'exchange' : body['type'] === 'return' ? 'return' : refuse(400, 'Choose return or exchange.');
    const reason = text(body['reason'], 60);
    if (!REASONS.includes(reason)) refuse(400, 'Choose one of the listed reasons.');
    const note = text(body['note'], 500);
    if (reason === 'Other' && !note) refuse(400, 'Please describe the problem.');
    const photos: unknown = body['evidence'] ?? [];
    if (!Array.isArray(photos) || photos.length > MAX_PHOTOS) refuse(400, `Attach at most ${MAX_PHOTOS} photos.`);
    if ((photos as unknown[]).some((p) => typeof p !== 'string' || p.length > MAX_PHOTO_CHARS || !PHOTO.test(p))) refuse(400, 'A photo could not be accepted. Use a JPG, PNG or WebP image.');

    let exchange: DemoReturn['exchange'];
    if (type === 'exchange') {
      const variants = variantsOf((await ctx.catalogue()).find((p) => p['id'] === line.product.id));
      const pick = (label: string, value: unknown, all: string[], open: string[]) => {
        if (!all.length) return undefined;
        if (typeof value !== 'string' || !all.includes(value)) refuse(400, `Choose a ${label} for the replacement.`);
        if (!open.includes(value as string)) refuse(409, `${value} is not available right now. Choose another ${label}.`);
        return value as string;
      };
      exchange = {
        size: pick('size', body['exchange']?.size, variants.sizes, variants.availableSizes),
        color: pick('colour', body['exchange']?.color, variants.colors, variants.availableColors),
      };
    }

    let id: string;
    do id = `RET-${Math.floor(10_000_000 + Math.random() * 90_000_000)}`; while (all.some((r) => r.id === id));
    const now = new Date().toISOString();
    const status = flowOf(type)[0];
    // Refunded: what was paid for the item, GST included. The delivery charge is per order and is not refunded.
    const paid = summarize([line], 0).total;
    const shipped = order.delivery?.warehouseId ? { id: order.delivery.warehouseId, name: order.delivery.warehouseName ?? order.delivery.warehouseId, city: order.delivery.warehouseCity ?? '' } : undefined;
    if ((photos as string[]).length) await saveReturnPhotos(id, photos as string[]);
    const request: DemoReturn = {
      id,
      customerKey: user.id,
      orderId: order.id,
      lineKey: line.key,
      product: { productId: line.product.id, name: line.product.name, image: line.product.image, price: line.product.price, quantity: line.quantity, ...(line.size ? { size: line.size } : {}), ...(line.color ? { color: line.color } : {}) },
      type,
      reason,
      note,
      photoCount: (photos as string[]).length,
      refundAmount: type === 'return' ? paid : 0,
      refundMethod: type === 'return' ? refundMethod(order.payment) : '',
      refundReference: '',
      ...(exchange ? { exchange } : {}),
      status,
      rejectionReason: '',
      deliveredOn: window.deliveredOn,
      deadlineOn: window.deadlineOn,
      createdAt: now,
      updatedAt: now,
      customer: { id: user.id, name: user.name || order.address.name, email: user.email, mobile: user.mobile },
      order: { id: order.id, placedAt: order.placedAt, payment: order.payment, total: order.summary.total, address: order.address },
      ...(shipped ? { warehouse: shipped } : {}),
      events: [{ status, note, at: now, byName: user.name || order.address.name, byRole: 'customer' }],
    };
    all.unshift(request);
    notify(db, 'customer', user.id, id, status, `${CUSTOMER_MESSAGES[status]} (${request.product.name}, order #${order.id})`);
    notify(db, 'admin', null, id, `New ${type} request`, `${request.customer.name} requested a ${type} for ${request.product.name} (order #${order.id}). Reason: ${reason}.`);
    return { result: await toDetail(request) };
  }
  return undefined;
}

/** Same rule as the server: open for five days from delivery. */
function windowOf(order: Order) {
  const w = returnWindow(order);
  const deliveredOn = w.deliveredOn ? istDay(w.deliveredOn) : '';
  const deadlineOn = w.deadline ? istDay(w.deadline) : '';
  const base = { deliveredOn, deadlineOn };
  if (w.state === 'cancelled') return { ...base, eligible: false, code: 'CANCELLED', message: 'This order was cancelled.' };
  if (w.state === 'not-delivered') return { ...base, eligible: false, code: 'NOT_DELIVERED', message: 'Returns open once the order has been delivered.' };
  if (w.state === 'expired') return { ...base, eligible: false, code: 'EXPIRED', daysLeft: 0, message: `The ${RETURN_WINDOW_DAYS}-day return period ended on ${deadlineOn}.` };
  const daysLeft = w.daysLeft ?? 0;
  return { ...base, eligible: true, code: 'OK', daysLeft, message: daysLeft === 0 ? 'Last day to request a return.' : `${daysLeft} day${daysLeft === 1 ? '' : 's'} left to request a return.` };
}

/** Sizes and colours the product can be exchanged into: sizes still in stock. */
function variantsOf(product: DemoRecord | undefined) {
  const sizes: string[] = Array.isArray(product?.['sizes']) ? product!['sizes'] : [];
  const colors: string[] = Array.isArray(product?.['colors']) ? product!['colors'] : [];
  return { sizes, colors, availableSizes: sizes.filter((s) => availableFor(product as never, s) > 0), availableColors: colors };
}

export { ReturnError };

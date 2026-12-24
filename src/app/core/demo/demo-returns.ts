/**
 * Demo mode only: sample return, refund and exchange requests for the admin console, kept in the browser's
 * demo database so that approving, rejecting and moving a request along all work. The rules copy
 * server/src/returns.js; with the backend (npm run start:admin) the real requests are shown instead.
 */
import { DemoRecord } from './demo-admin';

const RETURN_FLOW = ['Refund Requested', 'Return Approved', 'Product Pickup Scheduled', 'Product Received', 'Refund Processing', 'Refund Completed'];
const EXCHANGE_FLOW = ['Exchange Requested', 'Exchange Approved', 'Pickup Scheduled', 'Product Received', 'Replacement Processing', 'Replacement Shipped', 'Exchange Completed'];
const REJECTED = { return: 'Refund Rejected', exchange: 'Exchange Rejected' } as const;
const GROUPS: Record<string, string[]> = {
  pending: ['Refund Requested', 'Exchange Requested'],
  approved: ['Return Approved', 'Exchange Approved', 'Product Pickup Scheduled', 'Pickup Scheduled', 'Product Received', 'Replacement Processing', 'Replacement Shipped'],
  rejected: ['Refund Rejected', 'Exchange Rejected'],
  completed: ['Refund Completed', 'Exchange Completed'],
};
const RETURN_WINDOW_DAYS = 5;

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
  orderId: string;
  lineKey: string;
  product: { productId: string; name: string; image: string; price: number; quantity: number; size?: string };
  type: Kind;
  reason: string;
  note: string;
  evidence: string[];
  refundAmount: number;
  refundMethod: string;
  refundReference: string;
  exchange?: { size?: string };
  status: string;
  rejectionReason: string;
  deliveredOn: string;
  deadlineOn: string;
  createdAt: string;
  updatedAt: string;
  customer: { id: string; name: string; email: string; mobile: string };
  order: { id: string; placedAt: string; payment: string; total: number; address: { name: string; line: string; city: string; state: string; pincode: string; phone: string } };
  events: DemoReturnEvent[];
}

export interface ReturnsData {
  /** Sample requests, created the first time the console asks for them. */
  sampleReturns?: DemoReturn[];
}

class ReturnError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const flowOf = (type: Kind) => (type === 'exchange' ? EXCHANGE_FLOW : RETURN_FLOW);
const isFinal = (type: Kind, status: string) => status === flowOf(type).at(-1) || status === REJECTED[type];

function nextStatuses(type: Kind, status: string): string[] {
  const flow = flowOf(type);
  const at = flow.indexOf(status);
  if (at < 0 || at === flow.length - 1) return [];
  const next = [flow[at + 1]];
  if (at < flow.indexOf('Product Received')) next.push(REJECTED[type]);
  return next;
}

const refundMethod = (payment: string) =>
  payment === 'Cash on Delivery' ? 'Bank transfer or UPI (our team will contact you for details)' : `Original payment method (${payment})`;

const day = (iso: string) => iso.slice(0, 10);
const daysAgo = (days: number, hour = 11) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
};
const addDays = (iso: string, days: number) => new Date(Date.parse(iso) + days * 86_400_000).toISOString();

/** Who asked, what, why, how far it has got and when it was raised. Mobiles and emails are made up. */
const SEEDS: [name: string, mobile: string, city: string, state: string, pincode: string, type: Kind, reason: string, note: string, status: string, raisedDaysAgo: number, payment: string][] = [
  ['Ananya Patel', '9876543210', 'Pune', 'Maharashtra', '411001', 'return', 'Size or fit issue', 'The kurta is too tight at the shoulders.', 'Refund Requested', 0, 'UPI'],
  ['Rohan Das', '9830065432', 'Kolkata', 'West Bengal', '700019', 'exchange', 'Size or fit issue', 'Please send one size larger.', 'Exchange Requested', 1, 'Credit / Debit Card'],
  ['Sneha Reddy', '9988776655', 'Hyderabad', 'Telangana', '500034', 'return', 'Product damaged', 'The border of the saree is torn near the pallu.', 'Return Approved', 2, 'UPI'],
  ['Kavya Menon', '9900123456', 'Kochi', 'Kerala', '682016', 'return', 'Wrong product received', 'Received a different colour from the one ordered.', 'Product Pickup Scheduled', 3, 'Cash on Delivery'],
  ['Arjun Mehta', '9822045678', 'Jaipur', 'Rajasthan', '302001', 'exchange', 'Product defective', 'The clasp of the necklace does not close.', 'Pickup Scheduled', 4, 'UPI'],
  ['Ishita Gupta', '9741055667', 'Bengaluru', 'Karnataka', '560095', 'return', 'Product not as described', 'The fabric is thinner than shown in the photos.', 'Product Received', 5, 'Credit / Debit Card'],
  ['Karan Shah', '9765432109', 'Surat', 'Gujarat', '395007', 'return', 'Size or fit issue', 'Too long for me.', 'Refund Processing', 6, 'UPI'],
  ['Maya Patel', '9825012303', 'Ahmedabad', 'Gujarat', '380015', 'return', 'Product damaged', 'Stain on the front of the gown.', 'Refund Completed', 9, 'Credit / Debit Card'],
  ['Vikram Singh', '9810177889', 'Chandigarh', 'Chandigarh', '160017', 'exchange', 'Size or fit issue', 'Need size L instead of M.', 'Replacement Shipped', 8, 'Cash on Delivery'],
  ['Aisha Khan', '9884011223', 'Chennai', 'Tamil Nadu', '600017', 'exchange', 'Wrong product received', 'Received a cardigan in grey, ordered beige.', 'Exchange Completed', 12, 'UPI'],
  ['Dev Nair', '9946012345', 'Thiruvananthapuram', 'Kerala', '695010', 'return', 'Other', 'Changed my mind after wearing it once.', 'Refund Rejected', 10, 'UPI'],
  ['Olivia Bennett', '9845012301', 'Bengaluru', 'Karnataka', '560038', 'return', 'Missing accessories', 'The dupatta was missing from the kurta set.', 'Refund Requested', 1, 'Cash on Delivery'],
  ['Noah Kim', '9819012304', 'Mumbai', 'Maharashtra', '400050', 'exchange', 'Product defective', 'One earring has a loose stone.', 'Exchange Approved', 3, 'Credit / Debit Card'],
  ['Sofia Rivera', '9811012305', 'New Delhi', 'Delhi', '110024', 'return', 'Product not as described', 'The colour is much darker than in the photos.', 'Refund Requested', 2, 'UPI'],
];

const SYSTEM_NOTES: Record<string, string> = {
  'Return Approved': 'Return approved after checking the photos.',
  'Exchange Approved': 'Exchange approved; the replacement size is in stock.',
  'Product Pickup Scheduled': 'Pickup booked with the courier.',
  'Pickup Scheduled': 'Pickup booked with the courier.',
  'Product Received': 'Product received at the warehouse and checked.',
  'Refund Processing': 'Refund sent to the payment provider.',
  'Refund Completed': 'Refund completed.',
  'Replacement Processing': 'Replacement packed.',
  'Replacement Shipped': 'Replacement handed to the courier.',
  'Exchange Completed': 'Replacement delivered.',
  'Refund Rejected': 'The product was worn, so it cannot be returned.',
};

function seed(products: readonly DemoRecord[]): DemoReturn[] {
  const usable = products.filter((p) => p['id'] && p['name'] && Number.isFinite(p['price']));
  return SEEDS.map(([name, mobile, city, state, pincode, type, reason, note, status, raised, payment], i) => {
    const item = usable[(i * 7) % usable.length];
    const sizes = (item['sizes'] as string[] | undefined) ?? [];
    const size = sizes[i % Math.max(1, sizes.length)];
    const createdAt = daysAgo(raised, 10 + (i % 8));
    const placedAt = addDays(createdAt, -4);
    const deliveredOn = day(addDays(createdAt, -1));
    const email = `${name.toLowerCase().replace(/\s+/g, '.')}@example.com`;
    const flow = flowOf(type);
    const reached = status === REJECTED[type] ? [flow[0], status] : flow.slice(0, flow.indexOf(status) + 1);
    const events: DemoReturnEvent[] = reached.map((s, k) => ({
      status: s,
      note: k === 0 ? note : (SYSTEM_NOTES[s] ?? ''),
      at: new Date(Math.min(Date.parse(createdAt) + k * 6 * 3_600_000, Date.now())).toISOString(),
      byName: k === 0 ? name : 'Super Admin',
      byRole: k === 0 ? 'customer' : 'admin',
    }));
    const updatedAt = events.at(-1)!.at;
    const orderId = `CL-${String(8100 + i * 9).padStart(4, '0')}`;
    const line = 'Sample address';
    return {
      id: `RR-${String(1001 + i)}`,
      orderId,
      lineKey: [item['id'], size ?? '', ''].join('_'),
      product: { productId: String(item['id']), name: String(item['name']), image: String(item['image'] ?? ''), price: Number(item['price']), quantity: 1, ...(size ? { size } : {}) },
      type,
      reason,
      note,
      evidence: [],
      refundAmount: type === 'return' ? Number(item['price']) : 0,
      refundMethod: type === 'return' ? refundMethod(payment) : '',
      refundReference: status === 'Refund Completed' ? `UTR${String(40213 + i * 311).padStart(9, '0')}` : '',
      ...(type === 'exchange' ? { exchange: size ? { size: sizes[(sizes.indexOf(size) + 1) % sizes.length] } : {} } : {}),
      status,
      rejectionReason: status === REJECTED[type] ? SYSTEM_NOTES[status] ?? '' : '',
      deliveredOn,
      deadlineOn: day(addDays(`${deliveredOn}T06:30:00Z`, RETURN_WINDOW_DAYS)),
      createdAt,
      updatedAt,
      customer: { id: `SAMPLE-${i + 1}`, name, email, mobile },
      order: { id: orderId, placedAt, payment, total: Number(item['price']), address: { name, line, city, state, pincode, phone: mobile } },
      events,
    };
  });
}

/** The request as the API returns it in lists. */
function toListItem(r: DemoReturn) {
  const { order, events, ...rest } = r;
  return { ...rest, nextStatuses: nextStatuses(r.type, r.status), flow: flowOf(r.type) };
}

function toDetail(r: DemoReturn) {
  return {
    ...toListItem(r),
    events: r.events,
    order: r.order,
    eligibilityAtRequest: { deliveredOn: r.deliveredOn, deadlineOn: r.deadlineOn, withinWindow: day(r.createdAt) <= r.deadlineOn },
  };
}

function moveTo(r: DemoReturn, status: string, adminName: string, extra: { note?: string; reason?: string; reference?: string }): void {
  if (isFinal(r.type, r.status)) throw new ReturnError(409, `This request is already "${r.status}".`);
  if (!nextStatuses(r.type, r.status).includes(status)) throw new ReturnError(409, `A request at "${r.status}" cannot move to "${status}".`);
  if (status === REJECTED[r.type] && !extra.reason?.trim()) throw new ReturnError(400, 'Enter a reason.');
  if (status === 'Refund Completed' && !extra.reference?.trim()) throw new ReturnError(400, 'Enter the refund reference.');
  const now = new Date().toISOString();
  r.status = status;
  r.updatedAt = now;
  if (extra.reason) r.rejectionReason = extra.reason.trim();
  if (extra.reference) r.refundReference = extra.reference.trim();
  r.events.push({ status, note: (extra.reason ?? extra.note ?? extra.reference ?? '').trim(), at: now, byName: adminName, byRole: 'admin' });
}

/**
 * Answers /admin/returns requests from the sample data. Returns undefined for any other path.
 * Throws a ReturnError, turned into an HTTP error by the caller, for a refused change.
 */
export function handleReturns(
  db: ReturnsData,
  products: readonly DemoRecord[],
  method: string,
  path: string,
  query: URLSearchParams,
  body: Record<string, any>,
  adminName: string,
): { result: unknown } | undefined {
  if (!path.startsWith('/admin/returns')) return undefined;
  const list = (db.sampleReturns ??= seed(products));
  const find = (id: string) => list.find((r) => r.id === id) ?? (() => { throw new ReturnError(404, 'Return request not found.'); })();

  if (path === '/admin/returns/summary') {
    const inGroup = (name: string) => list.filter((r) => GROUPS[name].includes(r.status)).length;
    return {
      result: {
        total: list.length, pending: inGroup('pending'), approved: inGroup('approved'), rejected: inGroup('rejected'),
        refundProcessing: list.filter((r) => r.status === 'Refund Processing').length, completed: inGroup('completed'),
        exchanges: list.filter((r) => r.type === 'exchange').length,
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
      .filter((r) => !term || `${r.orderId} ${r.id} ${r.customer.name} ${r.customer.email}`.toLowerCase().includes(term))
      .filter((r) => (type === 'return' || type === 'exchange' ? r.type === type : true))
      .filter((r) => (type === 'refund' ? r.type === 'return' && ['Product Received', 'Refund Processing', 'Refund Completed'].includes(r.status) : true))
      .filter((r) => (GROUPS[status] ? GROUPS[status].includes(r.status) : !status || r.status === status))
      .filter((r) => (!/^\d{4}-\d{2}-\d{2}$/.test(from) || day(r.createdAt) >= from) && (!/^\d{4}-\d{2}-\d{2}$/.test(to) || day(r.createdAt) <= to))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const pageSize = Math.min(50, Math.max(1, Number(query.get('pageSize')) || 10));
    const page = Math.min(Math.max(1, Number(query.get('page')) || 1), Math.max(1, Math.ceil(matching.length / pageSize)));
    return { result: { items: matching.slice((page - 1) * pageSize, page * pageSize).map(toListItem), total: matching.length, page, pageSize } };
  }

  const detail = path.match(/^\/admin\/returns\/([^/]+)$/);
  if (detail && method === 'GET') return { result: toDetail(find(detail[1])) };

  const action = path.match(/^\/admin\/returns\/([^/]+)\/(approve|reject|status)$/);
  if (action && method === 'POST') {
    const r = find(action[1]);
    const status = action[2] === 'approve' ? (r.type === 'exchange' ? 'Exchange Approved' : 'Return Approved')
      : action[2] === 'reject' ? REJECTED[r.type]
      : String(body['status'] ?? '');
    moveTo(r, status, adminName, { note: body['note'], reason: body['reason'], reference: body['reference'] });
    return { result: toDetail(r) };
  }
  return undefined;
}

export { ReturnError };

import { HttpErrorResponse, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { from } from 'rxjs';
import { PRODUCT_DETAILS } from '../data/product-details.data';
import { AuthSession, AuthUser } from '../models/auth.model';
import { DeliveryQuote } from '../models/delivery.model';
import { Address, Order } from '../models/order.model';
import { CartItem, CartLine } from '../models/product.model';
import { MobileVerificationService } from '../services/mobile-verification.service';
import { ONLINE_PAYMENTS } from '../delivery/payment-methods';
import { canCancel, isCancelled } from '../utils/order-status';
import { lineProfile, summarize } from '../utils/pricing';
import { GSTIN_PATTERN, GstError } from '../tax/gst';
import { readStorage, writeStorage } from '../utils/storage';
import { DELIVERY_ZONES } from '../config/delivery-zones';
import { normalizeMobile, PINCODE_PATTERN } from '../utils/validators';
import { DEMO_DB_KEY, DEMO_MODE } from './demo-mode';
import { AdminData, DemoError, adjustStock, ensureCategories, ensureProducts, handleAdmin } from './demo-admin';
import { availableFor } from '../inventory/size-stock';
import { Account, CUSTOMER_ROLE, isAvailable, nextId, permissionsOf, splitName } from '../accounts/account.model';
import { AccountStore } from '../accounts/account.store';
import { hashPassword } from '../accounts/password';

interface DemoDb extends AdminData {
  sessions: Record<string, { userId: string; expiresAt: number }>;
  /**
   * Keyed by user id, or "guest:<mobile>" for a guest with a verified mobile that no account uses yet. When that
   * number signs in or creates an account, its guest orders and addresses move to the account (claimGuest).
   */
  wishlist: Record<string, string[]>;
  addresses: Record<string, Address[]>;
  orders: Record<string, Order[]>;
  /** Last invoice sequence used, so numbers are never repeated. */
  invoiceSeq: number;
}

const DB_KEY = DEMO_DB_KEY;
const SESSION_DAYS = 7;

function load(): DemoDb {
  const saved = readStorage(DB_KEY) as Partial<DemoDb> | null;
  // Unreadable data is reported and left alone, so nothing is overwritten with an empty store.
  if (saved === null && rawExists()) throw new DemoError(500, 'DAMAGED', 'The saved shop data in this browser is damaged and could not be read.');
  const db: DemoDb = { sessions: {}, wishlist: {}, addresses: {}, orders: {}, invoiceSeq: 0, ...saved };
  return db;
}

function rawExists(): boolean {
  try {
    return localStorage.getItem(DB_KEY) !== null;
  } catch {
    return false;
  }
}

const nextInvoiceNumber = (db: DemoDb, placedAt: string) =>
  `INV-${new Date(placedAt).getFullYear() || new Date().getFullYear()}-${String(++db.invoiceSeq).padStart(4, '0')}`;

/** CL + 9 digits of the time; never one already used, even for two orders in the same millisecond. */
function uniqueOrderId(db: DemoDb): string {
  const used = new Set(Object.values(db.orders).flat().map((o) => o.id));
  let stamp = Date.now();
  while (used.has(`CL${stamp.toString().slice(-9)}`)) stamp++;
  return `CL${stamp.toString().slice(-9)}`;
}

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** The key under which a verified guest's orders and addresses are kept. */
const guestKey = (mobile: string) => `guest:${mobile}`;

/**
 * Moves the orders and addresses a guest placed with this mobile number into the account, once the number is proven
 * to be the account's: by OTP at login or sign-up, or by OTP at guest checkout in this browser. Orders keep their ids,
 * so their delivery status, invoices and tracking stay the same. Returns whether anything moved.
 */
function claimGuest(db: DemoDb, accountId: string, mobile: string | null | undefined): boolean {
  const key = mobile ? guestKey(normalizeMobile(mobile)) : '';
  if (!key || key === accountId || !(key in db.orders || key in db.addresses)) return false;
  const mine = db.orders[accountId] ?? [];
  const known = new Set(mine.map((o) => o.id));
  const moved = (db.orders[key] ?? []).filter((o) => !known.has(o.id)).map((o) => ({ ...o, customerId: accountId }));
  db.orders[accountId] = [...moved, ...mine].sort((a, b) => b.placedAt.localeCompare(a.placedAt));
  const saved = db.addresses[accountId] ?? [];
  db.addresses[accountId] = [...saved, ...(db.addresses[key] ?? []).filter((a) => !saved.some((s) => s.id === a.id))];
  delete db.orders[key];
  delete db.addresses[key];
  return true;
}

function startSession(db: DemoDb, user: AuthUser): AuthSession {
  const token = newId('demo');
  const expiresAt = Date.now() + SESSION_DAYS * 86_400_000;
  db.sessions[token] = { userId: user.id, expiresAt };
  return { token, user, expiresAt };
}

function priceLines(items: CartItem[], catalogue: Record<string, any>[]): CartLine[] {
  // Checked per size, with every line of the same product and size counted together.
  const wanted = new Map<string, number>();
  for (const item of items) wanted.set(`${item.productId}|${item.size ?? ''}`, (wanted.get(`${item.productId}|${item.size ?? ''}`) ?? 0) + item.quantity);
  return items.map((item) => {
    const found = catalogue.find((p) => p['id'] === item.productId);
    if (!found || found['status'] === 'inactive' || !(found['stock'] > 0)) {
      throw new DemoError(409, 'OUT_OF_STOCK', 'An item in your bag is no longer available. Remove it and try again.');
    }
    const sizeList: string[] = found['sizes'] ?? [];
    if (sizeList.length && (!item.size || !sizeList.includes(item.size))) {
      throw new DemoError(409, 'OUT_OF_STOCK', `Please choose a size for ${found['name']}.`);
    }
    const left = availableFor(found as never, item.size);
    const asked = wanted.get(`${item.productId}|${item.size ?? ''}`) ?? item.quantity;
    if (asked > left) {
      const which = item.size ? `size ${item.size} of ${found['name']}` : found['name'];
      throw new DemoError(409, 'OUT_OF_STOCK', left > 0 ? `Only ${left} left in ${which}. Reduce the quantity and try again.` : `${which[0].toUpperCase()}${which.slice(1)} is out of stock. Remove it or choose another size.`);
    }
    const { gallery, sizes, colors, specs, badge, variant, sizeStock: _stock, ...rest } = found; // the order keeps no stock counts
    const product = { ...rest, details: { ...PRODUCT_DETAILS[found['id']], gallery, sizes, colors, specs, badge, variant } } as unknown as CartLine['product'];
    const key = [item.productId, item.size ?? '', item.color ?? ''].join('_');
    const line: CartLine = { ...item, key, product, total: product.price * item.quantity };
    try {
      return { ...line, gst: lineProfile(line) }; // the rate and HSN stay with the order even if the product changes later
    } catch (error) {
      if (error instanceof GstError) throw new DemoError(422, 'TAX_NOT_CONFIGURED', `${error.message} Please contact the store.`);
      throw error;
    }
  });
}

/**
 * Puts back the stock of every cancelled order that took some and has not given it back yet, in the sizes ordered.
 * Each order is restored once: it records when. Delivered orders keep theirs sold. Returns true when anything changed.
 */
function restock(db: DemoDb): boolean {
  const catalogue = db.products;
  if (!catalogue) return false;
  let changed = false;
  for (const order of Object.values(db.orders).flat()) {
    if (!order.inventory || order.inventory.restoredAt || !isCancelled(order)) continue;
    for (const line of order.lines) {
      const record = catalogue.find((p) => p['id'] === line.product?.id);
      if (record) adjustStock(record, line.size, -line.quantity);
    }
    order.inventory = { ...order.inventory, restoredAt: new Date().toISOString() };
    changed = true;
  }
  return changed;
}

/** The account as the rest of the app sees it: never with its password. */
const toUser = (a: Account): AuthUser => ({
  id: a.id, role: a.accountType, name: a.name, email: a.email, mobile: a.mobile,
  gender: a.gender as AuthUser['gender'], dateOfBirth: a.dateOfBirth, accountType: 'Customer', ...(a.avatar ? { avatar: a.avatar } : {}),
});

/** Refuses disabled accounts, then records the login. */
function signIn(store: AccountStore, db: DemoDb, found: Account, portal: unknown): AuthSession {
  if (found.deletedAt) throw new DemoError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
  if (found.status !== 'Active') throw new DemoError(403, 'ACCOUNT_DISABLED', `This account is ${found.status.toLowerCase()}. Contact the administrator.`);
  if (portal === 'admin' && found.accountType !== 'admin') throw new DemoError(403, 'WRONG_PORTAL', 'This is a customer account. Use the customer login.');
  if (portal !== 'admin' && found.accountType === 'admin') throw new DemoError(403, 'WRONG_PORTAL', 'This is an admin account. Please use Admin Login.');
  if (found.accountType === 'admin' && store.roles().find((r) => r.id === found.roleId)?.status !== 'Active') {
    throw new DemoError(403, 'ACCOUNT_DISABLED', 'The role of this admin account is inactive.');
  }
  store.patch(found.id, { lastLoginAt: new Date().toISOString() });
  return startSession(db, toUser(found));
}

async function handle(request: HttpRequest<unknown>, guestMobile: string | null, store: AccountStore): Promise<unknown> {
  const url = new URL(request.urlWithParams, 'http://demo');
  const path = url.pathname.replace(/^\/api/, '');
  const method = request.method;
  const body = (request.body ?? {}) as Record<string, any>;
  // Hashed before reading the store, so nothing is awaited between reading and writing it.
  const passwordHash = body['password'] ? await hashPassword(body['password']) : undefined;
  const db = load();
  const save = <T>(result: T): T => {
    writeStorage(DB_KEY, db);
    return result;
  };

  // Orders cancelled since the last request (by the customer, or in Order Management in any tab) give their stock back.
  if (restock(db)) save(null);

  const token = request.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  const session = db.sessions[token];
  store.refresh();
  // A deleted, blocked or inactive account loses its session on the next request.
  const account = session && session.expiresAt > Date.now() ? store.accounts().find((a) => a.id === session.userId && isAvailable(a)) : undefined;
  const signedIn = (): Account => {
    if (!account) throw new DemoError(401, 'UNAUTHENTICATED', 'Please log in again.');
    return account;
  };
  const byMobile = (mobile: string) => store.accounts().find((a) => !!a.mobile && normalizeMobile(a.mobile) === mobile);
  /**
   * Whose orders and addresses these are: the signed-in account; for a guest who verified a mobile by OTP, the account
   * with that number (the same proof as logging in by OTP), else the guest's own key until an account uses the number.
   */
  const owner = (): string => {
    if (account) return account.id;
    if (!guestMobile) return signedIn().id;
    const holder = byMobile(guestMobile);
    return holder && isAvailable(holder) ? holder.id : guestKey(guestMobile);
  };
  /** claimGuest, unless another account uses the number: then its guest orders are that account's. */
  const claim = (accountId: string, mobile: string | null | undefined): boolean => {
    const holder = mobile ? byMobile(normalizeMobile(mobile)) : undefined;
    return (!holder || holder.id === accountId) && claimGuest(db, accountId, mobile);
  };
  const byEmail = (email: string) => store.accounts().find((a) => !!a.email && a.email.toLowerCase() === email.trim().toLowerCase());

  if (path === '/auth/register') {
    const email = String(body['email'] ?? '').trim().toLowerCase();
    const mobile = normalizeMobile(String(body['mobile'] ?? ''));
    if (email && byEmail(email)) throw new DemoError(409, 'EMAIL_TAKEN', 'An account with this email already exists. Please log in.');
    if (mobile && byMobile(mobile)) throw new DemoError(409, 'MOBILE_TAKEN', 'An account with this mobile number already exists. Please log in.');
    const now = new Date().toISOString();
    const created: Account = {
      // Never an id that still owns orders or addresses, so a new customer can never see someone else's.
      ...splitName(String(body['name'])), id: nextId('USR', [...store.accounts().map((a) => a.id), ...Object.keys(db.orders), ...Object.keys(db.addresses)], 1001), email, mobile,
      accountType: 'customer', roleId: CUSTOMER_ROLE, status: 'Active', createdAt: now, lastLoginAt: now, deletedAt: null,
      passwordHash, gender: '', dateOfBirth: '',
    };
    store.updateAccounts((list) => [...list, created]);
    claim(created.id, mobile); // verified by OTP on the sign-up form
    claim(created.id, guestMobile); // verified by OTP at guest checkout in this browser
    return save(startSession(db, toUser(created)));
  }
  if (path === '/auth/login') {
    const found = byEmail(String(body['email'] ?? ''));
    if (!found?.passwordHash || found.passwordHash !== passwordHash) throw new DemoError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
    const started = signIn(store, db, found, body['portal']);
    if (found.accountType === 'customer') claim(found.id, guestMobile); // verified at guest checkout in this browser
    return save(started);
  }
  if (path === '/auth/otp-login') {
    const found = byMobile(normalizeMobile(String(body['mobile'] ?? '')));
    // Only when no account has this number. An email account without one can add it under My Account.
    if (!found) throw new DemoError(404, 'NOT_FOUND', 'No account uses this mobile number. If you signed up with email, log in with your email and password, or create an account.');
    const started = signIn(store, db, found, 'customer');
    claim(found.id, found.mobile); // the number was just verified by OTP
    return save(started);
  }
  if (path === '/auth/me') return { user: toUser(signedIn()), expiresAt: session.expiresAt };
  if (path === '/auth/logout') {
    delete db.sessions[token];
    return save({});
  }
  if (path === '/account/profile') {
    const current = signedIn();
    const mobile = normalizeMobile(String(body['mobile'] ?? current.mobile));
    const other = mobile ? byMobile(mobile) : undefined;
    if (other && other.id !== current.id) throw new DemoError(409, 'MOBILE_TAKEN', 'Another account already uses this mobile number.');
    // The login email stays as it is, but an account created by mobile may add one.
    const email = current.email || String(body['email'] ?? '').trim().toLowerCase();
    if (!current.email && email && byEmail(email)) throw new DemoError(409, 'EMAIL_TAKEN', 'Another account already uses this email.');
    const next: Account = {
      ...current, ...splitName(String(body['name'] ?? current.name)), mobile, email,
      gender: String(body['gender'] ?? current.gender), dateOfBirth: String(body['dateOfBirth'] ?? current.dateOfBirth),
      avatar: 'avatar' in body ? (body['avatar'] ?? undefined) : current.avatar,
    };
    store.patch(current.id, next);
    return save({ user: toUser(next) });
  }

  const adminReply = await handleAdmin(db, method, path, body, () => toUser(signedIn()), permissionsOf(account, store.roles()), url.searchParams);
  if (adminReply) return save(adminReply.result);
  if (path === '/categories') return ensureCategories(db);
  if (path === '/products') {
    const created = !db.products;
    const list = await ensureProducts(db);
    return created ? save(list) : list; // the first read keeps the catalogue (and its size-wise stock) in the store
  }

  // Warehouses and Pincode Master code loads only when a pincode is checked.
  if (path === '/delivery/quote') return save(await (await import('./demo-pincodes')).quoteFor(db, url.searchParams.get('pincode') ?? ''));
  // Pincodes administrators added, edited or deleted, so address forms check against the same Pincode Master.
  if (path === '/pincodes/overlay') return save(await (await import('./demo-pincodes')).overlayFor(db));

  if (path === '/wishlist' && method === 'GET') return db.wishlist[signedIn().id] ?? [];
  const wish = path.match(/^\/wishlist\/([^/]+)$/);
  if (wish) {
    const id = signedIn().id;
    const rest = (db.wishlist[id] ?? []).filter((p) => p !== wish[1]);
    db.wishlist[id] = method === 'PUT' ? [...rest, wish[1]] : rest;
    return save(db.wishlist[id]);
  }

  const addressPath = path.match(/^\/addresses(?:\/([^/]+))?$/);
  if (addressPath) {
    const key = owner();
    const list = db.addresses[key] ?? [];
    if (method === 'GET') return list;
    if (method === 'DELETE') {
      db.addresses[key] = list.filter((a) => a.id !== addressPath[1]);
      return save({});
    }
    const address = { ...(body as Address), id: addressPath[1] ?? newId('adr') };
    db.addresses[key] = addressPath[1] ? list.map((a) => (a.id === address.id ? address : a)) : [...list, address];
    return save(address);
  }

  if (path === '/orders' && method === 'GET') {
    const key = owner();
    // A verified guest whose number has an account: anything still under the guest key moves to it first.
    if (!account && guestMobile && key !== guestKey(guestMobile) && claim(key, guestMobile)) save(null);
    return db.orders[key] ?? [];
  }
  if (path === '/orders') {
    const key = owner();
    const catalogue = await ensureProducts(db);
    const lines = priceLines(body['lines'] ?? [], catalogue);
    if (!lines.length) throw new DemoError(400, 'REJECTED', 'Your shopping bag is empty.');
    if (!ONLINE_PAYMENTS.includes(body['payment'])) throw new DemoError(400, 'REJECTED', 'Choose UPI, Credit/Debit Card or Net Banking.');
    const address = body['address'] as Address;
    const gstin = String(address?.gstin ?? '').trim().toUpperCase();
    if (gstin && !GSTIN_PATTERN.test(gstin)) throw new DemoError(400, 'REJECTED', 'Enter a valid 15-character GSTIN, or leave it blank.');
    if (gstin) address.gstin = gstin;
    else delete address.gstin;
    // The charge and time come from the delivery pincode, exactly as the checkout quoted them.
    const { orderDelivery, quoteFor } = await import('./demo-pincodes');
    const delivery = await quoteFor(db, String(address?.pincode ?? '').trim());
    if (!delivery.serviceable) throw new DemoError(400, 'REJECTED', delivery.message);
    const saved = db.addresses[key] ?? [];
    const addressId = saved.some((a) => a.id === address.id) ? address.id : newId('adr');
    db.addresses[key] = [...saved.filter((a) => a.id !== addressId), { ...address, id: addressId }];
    let holder = account ?? store.accounts().find((a) => a.id === key);
    // An account made from a verified mobile number has no name yet: the first delivery name completes the profile.
    if (holder && !holder.name?.trim() && address?.name?.trim()) {
      const named: Account = { ...holder, ...splitName(address.name.trim()) };
      store.updateAccounts((list) => list.map((a) => (a.id === named.id ? named : a)));
      holder = named;
    }
    const placedAt = new Date().toISOString();
    const order: Order = {
      id: uniqueOrderId(db),
      placedAt,
      customerId: key,
      customer: {
        name: holder?.name || address.name,
        mobile: normalizeMobile(holder?.mobile || guestMobile || address.phone || ''),
        ...(holder?.email || address.email ? { email: holder?.email || address.email } : {}),
      },
      lines,
      summary: summarize(lines, delivery.charge ?? DELIVERY_ZONES.distant.charge),
      address: { ...address, id: addressId },
      payment: body['payment'],
      // Warehouse, distance and date as the Pincode Master gave them now; later master edits do not change this order.
      delivery: orderDelivery(delivery, placedAt),
    };
    const { buildSnapshot } = await import('./demo-invoice'); // invoice code loads only when needed
    try {
      order.invoice = buildSnapshot(order, nextInvoiceNumber(db, order.placedAt), account && toUser(account));
    } catch (error) {
      if (error instanceof GstError) throw new DemoError(422, 'REJECTED', error.message);
      throw error;
    }
    // Stock is taken in the same write that saves the order, once: the order records it, and a cancellation gives it back once.
    for (const line of lines) adjustStock(catalogue.find((p) => p['id'] === line.product.id)!, line.size, line.quantity);
    order.inventory = { deductedAt: order.placedAt };
    db.orders[key] = [order, ...(db.orders[key] ?? [])];
    return save(order);
  }
  const invoice = path.match(/^\/orders\/([^/]+)\/invoice$/);
  if (invoice) {
    // Looked up only among this customer's orders, so nobody else's can be opened.
    const order = (db.orders[owner()] ?? []).find((o) => o.id === invoice[1]);
    if (!order) throw new DemoError(404, 'NOT_FOUND', 'This order was not found in your account.');
    if (!order.lines?.length) throw new DemoError(422, 'REJECTED', 'This order has no products, so there is no invoice.');
    const { buildSnapshot, toInvoice, upgradeSnapshot } = await import('./demo-invoice');
    if (!order.invoice) {
      // Placed before invoices were saved: issue it once from what the order stored.
      if (isCancelled(order)) throw new DemoError(409, 'REJECTED', 'No invoice is available for a cancelled order.');
      try {
        order.invoice = buildSnapshot(order, nextInvoiceNumber(db, order.placedAt), undefined, account?.email);
      } catch (error) {
        if (error instanceof GstError) throw new DemoError(422, 'REJECTED', error.message);
        throw error;
      }
      save(null);
    } else if (upgradeSnapshot(order)) save(null); // saved before GST was shown: recalculated once, same number
    return toInvoice(order.invoice, order);
  }
  const action = path.match(/^\/orders\/([^/]+)\/(cancel|return)$/);
  if (action) {
    const key = owner();
    const order = (db.orders[key] ?? []).find((o) => o.id === action[1]);
    if (!order) throw new DemoError(404, 'NOT_FOUND', 'Order not found.');
    if (action[2] === 'cancel') {
      if (!order.cancelledAt && !canCancel(order)) throw new DemoError(409, 'REJECTED', 'This order can no longer be cancelled: it has been handed to the courier or delivered.');
      order.cancelledAt ??= new Date().toISOString();
      restock(db); // its units can be bought again at once
    } else order.returnRequest = { ...(body as { type: 'return'; reason: string }), requestedAt: new Date().toISOString() };
    return save(order);
  }

  // Return, refund and exchange requests, and their notifications (demo-returns.ts, loaded only when needed).
  if (!/^\/(returns|notifications)(\/|$)|^\/orders\/[^/]+\/return-eligibility$/.test(path)) {
    throw new DemoError(501, 'DEMO_ONLY', 'This needs the backend, which is switched off in demo mode.');
  }
  const { ReturnError, handleCustomerReturns } = await import('./demo-returns');
  try {
    const reply = await handleCustomerReturns(db, {
      method, path, body,
      user: () => {
        const u = toUser(signedIn());
        return { id: u.id, name: u.name, email: u.email ?? '', mobile: u.mobile ?? '', role: u.role };
      },
      orders: () => db.orders[owner()] ?? [],
      catalogue: () => ensureProducts(db),
    });
    if (reply) return save(reply.result);
  } catch (error) {
    if (error instanceof ReturnError) throw new DemoError(error.status, 'REJECTED', error.message);
    throw error;
  }
  throw new DemoError(501, 'DEMO_ONLY', 'This needs the backend, which is switched off in demo mode.');
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Runs one request at a time. Each reads the whole store, may wait, then writes it back: two at once would let the
 * later write undo the earlier one (an order placed while another request was running could vanish). Across tabs
 * the browser's Web Locks keep them apart too, where available.
 */
function exclusive<T>(work: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  const run: Promise<T> = queue.then(() => (locks ? (locks.request(DB_KEY, work) as Promise<T>) : work()));
  queue = run.catch(() => undefined);
  return run;
}

/** Answers every /api request in the browser. `next` is never called for them, so nothing is sent. */
export const demoApiInterceptor: HttpInterceptorFn = (request, next) => {
  if (!DEMO_MODE || !request.url.startsWith('/api/')) return next(request);
  const guestMobile = inject(MobileVerificationService).verifiedMobile();
  const store = inject(AccountStore);
  return from(
    exclusive(() => handle(request, guestMobile, store)).then(
      (body) => new HttpResponse({ status: 200, body: structuredClone(body) }),
      (error) => {
        if (!(error instanceof DemoError)) throw error;
        throw new HttpErrorResponse({ status: error.status, url: request.url, error: { code: error.code, message: error.message } });
      },
    ),
  );
};

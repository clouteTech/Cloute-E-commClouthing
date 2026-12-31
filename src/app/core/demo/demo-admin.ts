/** Answers the admin console's requests in the browser while demo mode is on. */
import invoiceSettings from '../../../../server/config/invoice.json';
import { GST_SLABS } from '../tax/gst-config';
import { isGstSlab, isHsn } from '../tax/gst';
import { CATEGORIES } from '../data/categories.data';
import { AuthUser } from '../models/auth.model';
import { Category } from '../models/category.model';
import { Order, OrderDateChange } from '../models/order.model';
import { isCancelled } from '../utils/order-status';
import { SizeStock, sizeRow, sizeRowsFor, sizeTotals } from '../inventory/size-stock';
import type { ReturnsData } from './demo-returns';
import type { DirectoryData } from './demo-pincodes';

export type DemoRecord = Record<string, any>;

export interface AdminData extends ReturnsData, DirectoryData {
  /** The catalogue as the admin last saved it. Filled from server/data on first use. */
  products?: DemoRecord[];
  /** Absent until first needed; then the built-in six plus any an administrator added. */
  categories?: Category[];
  dateChanges?: Record<string, OrderDateChange[]>;
}

export class DemoError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

/** The permission a change needs. Reading is open to any admin, so shared screens keep working. */
function needed(method: string, path: string): string | undefined {
  if (/^\/admin\/orders\/[^/]+\/invoice$/.test(path)) return 'invoices:view';
  if (/^\/admin\/(warehouses|pincodes)/.test(path)) return method === 'GET' ? 'settings:view' : 'settings:edit';
  if (method === 'GET') return undefined;
  if (path.startsWith('/admin/categories')) return method === 'POST' ? 'categories:create' : method === 'DELETE' ? 'categories:delete' : 'categories:edit';
  if (path.startsWith('/admin/products')) return method === 'POST' ? 'products:create' : method === 'DELETE' ? 'products:delete' : 'products:edit';
  if (path.startsWith('/admin/orders')) return 'orders:edit';
  return 'returns:edit';
}

const fail = (message: string, status = 400): never => {
  throw new DemoError(status, 'REJECTED', message);
};

/**
 * A product record with its derived fields worked out again: one stock row per size (older records get theirs
 * shared out from the overall numbers, see sizeRowsFor), and the overall stock (units available) and sold as
 * the totals of those rows. Running it twice changes nothing.
 */
export const withComputed = (p: DemoRecord): DemoRecord => {
  const { sizeStock: saved, ...rest } = p;
  const status = p['status'] ?? 'active';
  const sizes: string[] = Array.isArray(p['sizes']) ? p['sizes'] : [];
  const rows = sizeRowsFor(sizes, saved, { stock: p['stock'], sold: p['sold'] });
  const totals = rows.length ? sizeTotals(rows) : null;
  const stock = totals ? totals.available : Math.max(0, p['stock'] ?? 10);
  return {
    ...rest,
    ...(rows.length ? { sizeStock: rows } : {}),
    status,
    sold: totals ? totals.sold : Math.max(0, p['sold'] ?? 0),
    stock,
    available: status === 'active' && stock > 0,
    discount: p['originalPrice'] > 0 ? Math.round((1 - p['price'] / p['originalPrice']) * 100) : 0,
  };
};

/**
 * Records units of a product as sold (positive) or returned to stock (negative), in the size ordered. Never takes a
 * count below zero. The record is changed in place, so the caller saves the store afterwards.
 */
export function adjustStock(record: DemoRecord, size: string | undefined, sold: number): void {
  const rows: SizeStock[] | undefined = record['sizeStock'];
  const row = size ? rows?.find((r) => r.size === size) : undefined;
  if (rows?.length && row) {
    record['sizeStock'] = rows.map((r) => (r === row ? sizeRow(r.size, r.stockQuantity, Math.max(0, r.soldQuantity + sold)) : r));
  } else {
    record['stock'] = Math.max(0, (record['stock'] ?? 0) - sold);
    record['sold'] = Math.max(0, (record['sold'] ?? 0) + sold);
  }
  Object.assign(record, withComputed(record));
}

/** The store's categories, starting from the built-in six. */
export function ensureCategories(db: AdminData): Category[] {
  return (db.categories ??= structuredClone(CATEGORIES));
}

const slug = (text: string) => text.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Checks and tidies a category sent by the admin form. */
function categoryFrom(body: Record<string, any>, others: readonly Category[]): Omit<Category, 'id'> {
  const name = String(body['name'] ?? '').trim().replace(/\s+/g, ' ');
  if (!name) fail('Enter the category name.');
  if (name.length > 60) fail('Keep the category name to 60 characters.');
  if (!slug(name)) fail('Use letters or numbers in the category name.');
  if (others.some((c) => c.name.toLowerCase() === name.toLowerCase())) fail(`A category called "${name}" already exists.`);
  const navLabel = String(body['navLabel'] ?? '').trim() || name;
  if (navLabel.length > 30) fail('Keep the menu label to 30 characters.');
  const description = String(body['description'] ?? '').trim();
  if (description.length > 200) fail('Keep the description to 200 characters.');
  const image = String(body['image'] ?? '').trim();
  if (!/^(https:\/\/|\/assets\/|data:image\/)/.test(image)) fail('Add a category image.');
  const icon = body['icon'];
  if (!icon || typeof icon.name !== 'string' || !Array.isArray(icon.node)) fail('Choose an icon.');
  const subcategories = [...new Set((Array.isArray(body['subcategories']) ? body['subcategories'] : []).map((s: unknown) => String(s).trim()).filter(Boolean))] as string[];
  return { name, navLabel, description, image, icon, subcategories: subcategories.length ? subcategories : ['Other'] };
}

/**
 * The size rows the admin form sends, checked against what was sold. The stock of each size comes from the form;
 * units sold always come from the store's own record, so orders placed while the form was open are never lost.
 * Null for a product without sizes.
 */
function sizeStockFrom(body: Record<string, any>, current: DemoRecord | undefined): SizeStock[] | null {
  const sizes: string[] = Array.isArray(body['sizes']) ? body['sizes'].map((s: unknown) => String(s).trim()).filter(Boolean) : [];
  if (!sizes.length) return null;
  if (new Set(sizes.map((s) => s.toLowerCase())).size !== sizes.length) fail('Each size can only be listed once.');
  const before: SizeStock[] = current?.['sizeStock'] ?? [];
  const sent: Record<string, unknown>[] = Array.isArray(body['sizeStock']) ? body['sizeStock'] : [];
  for (const old of before) {
    if (old.soldQuantity > 0 && !sizes.includes(old.size)) fail(`Size ${old.size} has ${old.soldQuantity} sold, so it cannot be removed. Set its stock to ${old.soldQuantity} to stop selling it.`);
  }
  return sizes.map((size) => {
    const row = sent.find((r) => r?.['size'] === size);
    const stock = Number(row?.['stockQuantity'] ?? before.find((r) => r.size === size)?.stockQuantity ?? 0);
    const sold = before.find((r) => r.size === size)?.soldQuantity ?? 0;
    if (!Number.isInteger(stock) || stock < 0) fail(`Enter the stock of size ${size} as a whole number, 0 or more.`);
    if (stock > 1_000_000) fail(`The stock of size ${size} is too large.`);
    if (stock < sold) fail(`Size ${size} has ${sold} sold, so its stock cannot be less than ${sold}.`);
    return sizeRow(size, stock, sold);
  });
}

export async function ensureProducts(db: AdminData): Promise<DemoRecord[]> {
  if (!db.products) {
    const seed = (await import('../../../../server/data/catalogue.json')).default as unknown as DemoRecord[];
    db.products = seed.map((p) => withComputed(structuredClone(p)));
  } else if (db.products.some((p) => Array.isArray(p['sizes']) && p['sizes'].length && !p['sizeStock'])) {
    db.products = db.products.map(withComputed); // saved before sizes had their own stock: totals are kept
  }
  return db.products;
}

const day = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** Returns `undefined` when the request is not an admin one. The caller saves `db` afterwards. */
export async function handleAdmin(
  db: AdminData & { orders: Record<string, Order[]> },
  method: string,
  path: string,
  body: Record<string, any>,
  user: () => AuthUser,
  granted: ReadonlySet<string>,
  query: URLSearchParams = new URLSearchParams(),
): Promise<{ result: unknown } | undefined> {
  if (!path.startsWith('/admin/')) return undefined;
  const admin = user();
  if (admin.role !== 'admin') fail('Administrator access is required.', 403);
  const permission = needed(method, path);
  if (permission && !granted.has(permission)) fail('Your role does not allow this.', 403);
  const orders = () => Object.values(db.orders).flat();
  const order = (id: string) => orders().find((o) => o.id === id) ?? fail('Order not found.', 404);

  const category = path.match(/^\/admin\/categories(?:\/([^/]+))?$/);
  if (category) {
    const list = ensureCategories(db);
    const id = category[1];
    const current = list.find((c) => c.id === id);
    if (id && !current) fail('Category not found.', 404);
    if (method === 'GET') return { result: list };
    if (method === 'DELETE') {
      const used = (await ensureProducts(db)).filter((p) => p['category'] === id).length;
      if (used) fail(`${current!.name} still has ${used} ${used === 1 ? 'product' : 'products'}. Move ${used === 1 ? 'it' : 'them'} to another category or delete ${used === 1 ? 'it' : 'them'} first.`, 409);
      db.categories = list.filter((c) => c.id !== id);
      return { result: {} };
    }
    const fields = categoryFrom(body, list.filter((c) => c.id !== id));
    let newId = slug(fields.name);
    for (let n = 2; !id && list.some((c) => c.id === newId); n++) newId = `${slug(fields.name)}-${n}`;
    const saved: Category = { ...fields, id: id ?? newId };
    db.categories = id ? list.map((c) => (c.id === id ? saved : c)) : [...list, saved];
    return { result: saved };
  }

  const product = path.match(/^\/admin\/products(?:\/([^/]+))?$/);
  if (product) {
    const list = await ensureProducts(db);
    const id = product[1];
    const current = list.find((p) => p['id'] === id);
    if (id && !current) fail('Product not found.', 404);
    if (method === 'DELETE') {
      db.products = list.filter((p) => p['id'] !== id);
      return { result: {} };
    }
    if (!String(body['name'] ?? '').trim()) fail('Enter the product name.');
    if (!ensureCategories(db).some((c) => c.id === body['category'])) fail('Choose a category.');
    if (!(body['price'] >= 1) || !(body['originalPrice'] >= body['price'])) fail('Check the offer price and MRP.');
    if (!body['gallery']?.length) fail('Add at least one product image.');
    if (body['gstRate'] !== null && body['gstRate'] !== undefined && !isGstSlab(body['gstRate'])) fail(`Choose a GST rate: ${GST_SLABS.join('%, ')}%.`);
    if (body['hsn'] && !isHsn(body['hsn'])) fail('Enter the HSN code as 4, 6 or 8 digits.');
    const base = String(body['name']).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'product';
    let newId = base;
    for (let n = 2; list.some((p) => p['id'] === newId); n++) newId = `${base}-${n}`;
    const sizeStock = sizeStockFrom(body, current);
    const saved = withComputed({ reviews: 0, ...current, ...body, ...(sizeStock ? { sizeStock } : {}), id: id ?? newId, image: body['gallery'][0].src });
    if (!sizeStock) delete saved['sizeStock'];
    db.products = id ? list.map((p) => (p['id'] === id ? saved : p)) : [...list, saved];
    return { result: saved };
  }

  // Warehouse Master and Pincode Master (loaded only when an admin opens them).
  const directory = await (await import('./demo-pincodes')).handleDirectory(db, method, path, body, query);
  if (directory) return directory;

  if (path === '/admin/orders') return { result: orders().sort((a, b) => b.placedAt.localeCompare(a.placedAt)) };
  const history = path.match(/^\/admin\/orders\/([^/]+)\/date-history$/);
  if (history) return { result: db.dateChanges?.[history[1]] ?? [] };
  const date = path.match(/^\/admin\/orders\/([^/]+)\/date$/);
  if (date) {
    const found = order(date[1]);
    const next = String(body['date'] ?? '');
    const reason = String(body['reason'] ?? '').trim();
    if (isCancelled(found)) fail('The date of a cancelled order cannot be changed.', 409);
    if (!reason) fail('Enter a reason.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(next) || next > day(new Date().toISOString())) fail('Enter a date that is not in the future.');
    if (next === day(found.placedAt)) fail('Choose a date different from the current one.');
    const newDate = new Date(Math.min(Date.parse(`${next}T12:00:00+05:30`), Date.now())).toISOString();
    db.dateChanges ??= {};
    db.dateChanges[found.id] = [{ oldDate: found.placedAt, newDate, reason, changedBy: admin.name, changedAt: new Date().toISOString() }, ...(db.dateChanges[found.id] ?? [])];
    found.placedAt = newDate;
    return { result: found };
  }

  if (path === '/admin/invoices') {
    return {
      result: orders().filter((o) => o.invoice).map((o) => ({
        orderId: o.id, invoiceNumber: o.invoice!.invoiceNumber, generatedAt: o.invoice!.generatedAt, status: isCancelled(o) ? 'Cancelled' : 'Issued',
      })),
    };
  }
  const invoice = path.match(/^\/admin\/orders\/([^/]+)\/invoice$/);
  if (invoice) {
    const found = order(invoice[1]);
    if (!found.invoice) fail(`No invoice has been issued for this order yet (${invoiceSettings.company.name}).`, 404);
    const { toInvoice, upgradeSnapshot } = await import('./demo-invoice');
    upgradeSnapshot(found); // saved with the rest of the data by the caller
    return { result: toInvoice(found.invoice!, found) };
  }

  if (path.startsWith('/admin/returns')) {
    const { ReturnError, handleReturns } = await import('./demo-returns'); // returns code loads only when needed
    try {
      const { warehouses } = await (await import('./demo-pincodes')).ensureDirectory(db);
      const reply = await handleReturns(db, method, path, query, body, admin.name, warehouses);
      if (reply) return reply;
    } catch (error) {
      if (error instanceof ReturnError) fail(error.message, error.status);
      throw error;
    }
  }

  return fail('This action needs the backend.', 501);
}

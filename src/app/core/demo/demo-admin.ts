/** Answers the admin console's requests in the browser while demo mode is on. */
import invoiceSettings from '../../../../server/config/invoice.json';
import { GST_SLABS } from '../tax/gst-config';
import { isGstSlab, isHsn } from '../tax/gst';
import deliverySettings from '../../../../server/config/delivery.json';
import { CATEGORIES } from '../data/categories.data';
import { AuthUser } from '../models/auth.model';
import { Category } from '../models/category.model';
import { Order, OrderDateChange } from '../models/order.model';
import { isCancelled } from '../utils/order-status';
import { ReturnError, ReturnsData, handleReturns } from './demo-returns';

export type DemoRecord = Record<string, any>;

export interface AdminData extends ReturnsData {
  /** The catalogue as the admin last saved it. Filled from server/data on first use. */
  products?: DemoRecord[];
  /** Absent until first needed; then the built-in six plus any an administrator added. */
  categories?: Category[];
  locations?: DemoRecord[];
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
  if (/^\/admin\/masters\//.test(path)) return method === 'GET' ? 'settings:view' : 'settings:edit';
  if (method === 'GET') return undefined;
  if (path.startsWith('/admin/categories')) return method === 'POST' ? 'categories:create' : method === 'DELETE' ? 'categories:delete' : 'categories:edit';
  if (path.startsWith('/admin/products')) return method === 'POST' ? 'products:create' : method === 'DELETE' ? 'products:delete' : 'products:edit';
  if (path.startsWith('/admin/orders')) return 'orders:edit';
  return 'returns:edit';
}

const fail = (message: string, status = 400): never => {
  throw new DemoError(status, 'REJECTED', message);
};

const withComputed = (p: DemoRecord): DemoRecord => ({
  ...p,
  status: p['status'] ?? 'active',
  sold: p['sold'] ?? 0,
  stock: p['stock'] ?? 10,
  available: (p['status'] ?? 'active') === 'active' && (p['stock'] ?? 10) > 0,
  discount: p['originalPrice'] > 0 ? Math.round((1 - p['price'] / p['originalPrice']) * 100) : 0,
});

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

export async function ensureProducts(db: AdminData): Promise<DemoRecord[]> {
  if (!db.products) {
    const seed = (await import('../../../../server/data/catalogue.json')).default as unknown as DemoRecord[];
    db.products = seed.map((p) => withComputed(structuredClone(p)));
  }
  return db.products;
}

// Same defaults as server/src/config.js.
const WAREHOUSE = '560001';
const ROAD_FACTOR = 1.3;

const CITIES: Record<string, { name: string; prefix: RegExp }> = {
  bangalore: { name: 'Bangalore', prefix: /^56[0-2]\d{3}$/ },
  chennai: { name: 'Chennai', prefix: /^60[0-3]\d{3}$/ },
};

/** Same starting list as the server: every Bangalore and Chennai pincode, with its distance from the warehouse. */
async function ensureLocations(db: AdminData): Promise<DemoRecord[]> {
  if (db.locations) return db.locations;
  const pincodes = (await import('../../../../server/data/pincodes.json')).default as unknown as Record<string, [number, number, string, string]>;
  const rad = (d: number) => (d * Math.PI) / 180;
  const [lat1, lon1] = pincodes[WAREHOUSE];
  const now = new Date().toISOString();
  const list: DemoRecord[] = [];
  for (const [pincode, [lat2, lon2, district]] of Object.entries(pincodes)) {
    const city = /^Bengaluru/.test(district) ? 'Bangalore' : district === 'Chennai' ? 'Chennai' : null;
    if (!city) continue;
    const h = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
    const distanceKm = pincode === WAREHOUSE ? 0 : Math.round(12742 * Math.asin(Math.sqrt(h)) * ROAD_FACTOR);
    const slab = deliverySettings.slabs.find((s) => distanceKm <= s.maxKm) ?? deliverySettings.slabs.at(-1)!;
    list.push({ id: list.length + 1, city, locationName: `${district} ${pincode}`, pincode, distanceKm, deliveryDays: slab.days, status: 'active', updatedAt: now });
  }
  return (db.locations = list);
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
    const saved = withComputed({ reviews: 0, ...current, ...body, id: id ?? newId, image: body['gallery'][0].src });
    db.products = id ? list.map((p) => (p['id'] === id ? saved : p)) : [...list, saved];
    return { result: saved };
  }

  const master = path.match(/^\/admin\/masters\/(bangalore|chennai)(?:\/(\d+))?$/);
  if (master) {
    const list = await ensureLocations(db);
    const city = CITIES[master[1]];
    const id = master[2] ? Number(master[2]) : undefined;
    const current = list.find((l) => l['id'] === id && l['city'] === city.name);
    if (id !== undefined && !current) fail('Location not found.', 404);
    if (method === 'GET') return { result: id !== undefined ? current : list.filter((l) => l['city'] === city.name) };
    if (method === 'DELETE') {
      db.locations = list.filter((l) => l['id'] !== id);
      return { result: {} };
    }
    const pincode = String(body['pincode'] ?? '').trim();
    if (!city.prefix.test(pincode)) fail(`Enter a valid ${city.name} pincode.`);
    const taken = list.find((l) => l['pincode'] === pincode && l['id'] !== id);
    if (taken) fail(`Pincode ${pincode} already exists in the ${taken!['city']} master.`, 409);
    const saved = {
      ...body, pincode, city: city.name, updatedAt: new Date().toISOString(),
      id: id ?? Math.max(0, ...list.map((l) => l['id'])) + 1,
    };
    db.locations = id !== undefined ? list.map((l) => (l['id'] === id ? saved : l)) : [...list, saved];
    return { result: saved };
  }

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
    try {
      const reply = handleReturns(db, await ensureProducts(db), method, path, query, body, admin.name);
      if (reply) return reply;
    } catch (error) {
      if (error instanceof ReturnError) fail(error.message, error.status);
      throw error;
    }
  }

  return fail('This action needs the backend.', 501);
}

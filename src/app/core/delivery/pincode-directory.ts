import { PINCODE_PATTERN } from '../utils/validators';
import { PincodeLocation, PincodeMaster, PincodeOverlay, PlaceRecord } from '../data/pincode-master';

/**
 * Warehouses and the delivery settings of the Pincode Master. Three separate kinds of data:
 * - geography: public/assets/data/pincode-master.json (India Post pincodes), plus places administrators add (overlay);
 * - warehouses: public/assets/data/warehouses.json, where orders are dispatched from;
 * - delivery: public/assets/data/pincode-delivery.json, per pincode the warehouse, distance, days and availability.
 * The JSON files are the starting data; administrators' changes are saved by the store (the browser cannot write files)
 * and can be downloaded again as JSON from the Pincode Master.
 */
export const WAREHOUSES_URL = '/assets/data/warehouses.json';
export const PINCODE_DELIVERY_URL = '/assets/data/pincode-delivery.json';

export type Availability = 'active' | 'inactive';

export interface Warehouse {
  id: string;
  name: string;
  city: string;
  state: string;
  country: string;
  /** Where the warehouse is; distances are estimated from it. */
  pincode: string;
  status: Availability;
  updatedAt?: string;
}

/** How one pincode is served. A pincode without one is not serviceable. */
export interface PincodeDelivery {
  warehouseId: string;
  distanceKm: number;
  deliveryDays: number;
  status: Availability;
  updatedAt?: string;
}

/** Everything the store keeps: warehouses, delivery settings and the geography overlay. */
export interface DirectoryState extends PincodeOverlay {
  warehouses: Warehouse[];
  delivery: Record<string, PincodeDelivery>;
}

/** Messages customers see; the same on the product page, cart, address form and checkout. */
export const PINCODE_MESSAGES = {
  required: 'Pincode is required.',
  format: 'Please enter a valid 6-digit pincode.',
  notServiceable: 'Please enter a valid serviceable Indian pincode.',
  unavailable: 'Sorry, delivery is currently unavailable for this pincode.',
} as const;

export const LIMITS = { maxKm: 2500, maxDays: 30 } as const;

export type ServiceStatus = 'active' | 'inactive' | 'unassigned';

export interface Service {
  status: ServiceStatus;
  place: PincodeLocation;
  delivery?: PincodeDelivery;
  warehouse?: Warehouse;
}

/**
 * How a pincode is served right now. Active only when the pincode has delivery settings that are active and its
 * warehouse is active too. Null when the pincode is not in the master.
 */
export function serviceOf(master: PincodeMaster, state: DirectoryState, pincode: string): Service | null {
  const place = master.lookup(pincode);
  if (!place) return null;
  const delivery = state.delivery[place.pincode];
  if (!delivery) return { status: 'unassigned', place };
  const warehouse = state.warehouses.find((w) => w.id === delivery.warehouseId);
  if (!warehouse) return { status: 'unassigned', place, delivery };
  return { status: delivery.status === 'active' && warehouse.status === 'active' ? 'active' : 'inactive', place, delivery, warehouse };
}

/** Name shown for a pincode: the administrator's, the post office, or district and pincode. */
export const locationLabel = (place: PincodeLocation) => place.locationName || place.postOffice || `${place.district} ${place.pincode}`;
export const cityOf = (place: PincodeLocation) => place.city || place.district;

/** Delivery date for an order placed at `from`, `days` later. ISO date (yyyy-mm-dd), India time. */
export function expectedDate(days: number, from: Date | string = new Date()): string {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

// ---- Checking what administrators enter or import ----

export const isAvailability = (value: unknown): value is Availability => value === 'active' || value === 'inactive';

/** Null when fine, otherwise the problem. */
export function checkDistance(value: unknown): string | null {
  const n = Number(value);
  if (value === null || value === '' || !Number.isFinite(n) || n < 0 || n > LIMITS.maxKm) return `Enter a distance from 0 to ${LIMITS.maxKm} km.`;
  return Math.abs(n * 10 - Math.round(n * 10)) < 1e-9 ? null : 'Use at most one decimal place for the distance.';
}

export function checkDays(value: unknown): string | null {
  const n = Number(value);
  return value !== null && value !== '' && Number.isInteger(n) && n >= 1 && n <= LIMITS.maxDays ? null : `Enter whole delivery days from 1 to ${LIMITS.maxDays}.`;
}

/** Throws with a readable message when the warehouses file is not usable. */
export function parseWarehouses(data: unknown): Warehouse[] {
  const list = (data as { warehouses?: unknown } | null)?.warehouses;
  if (!Array.isArray(list)) throw new Error('Warehouses: "warehouses" must be a list.');
  return list.map((w, i) => {
    const row = w as Partial<Warehouse>;
    const text = (k: keyof Warehouse) => (typeof row[k] === 'string' ? (row[k] as string).trim() : '');
    if (!text('id') || !text('name') || !text('city') || !text('state') || !PINCODE_PATTERN.test(text('pincode')) || !isAvailability(row.status)) {
      throw new Error(`Warehouses: entry ${i + 1} needs id, name, city, state, a 6-digit pincode and status active or inactive.`);
    }
    return { id: text('id'), name: text('name'), city: text('city'), state: text('state'), country: text('country') || 'India', pincode: text('pincode'), status: row.status! };
  });
}

/** Throws when the delivery file is not usable; rows that are wrong are reported, not skipped silently. */
export function parseDelivery(data: unknown, warehouses: readonly Warehouse[]): Record<string, PincodeDelivery> {
  const records = (data as { records?: unknown } | null)?.records;
  if (!records || typeof records !== 'object' || Array.isArray(records)) throw new Error('Pincode delivery: "records" must be an object keyed by pincode.');
  const out: Record<string, PincodeDelivery> = {};
  for (const [code, value] of Object.entries(records)) {
    const problem = checkDeliveryRow(code, value, warehouses);
    if (problem) throw new Error(`Pincode delivery: ${problem}`);
    const r = value as PincodeDelivery;
    out[code] = { warehouseId: r.warehouseId, distanceKm: Number(r.distanceKm), deliveryDays: Number(r.deliveryDays), status: r.status };
  }
  return out;
}

function checkDeliveryRow(code: string, value: unknown, warehouses: readonly Warehouse[]): string | null {
  if (!PINCODE_PATTERN.test(code)) return `${code} is not a 6-digit pincode.`;
  const r = value as Partial<PincodeDelivery> | null;
  if (!r || typeof r !== 'object') return `${code} has no settings.`;
  if (!warehouses.some((w) => w.id === r.warehouseId)) return `${code}: unknown warehouse ${String(r.warehouseId)}.`;
  const problem = checkDistance(r.distanceKm) ?? checkDays(r.deliveryDays);
  if (problem) return `${code}: ${problem}`;
  return isAvailability(r.status) ? null : `${code}: availability must be active or inactive.`;
}

/** The starting data, read from the JSON files once per page. */
export async function loadSeed(): Promise<Pick<DirectoryState, 'warehouses' | 'delivery'>> {
  const get = async (url: string) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Could not load ${url} (HTTP ${response.status}).`);
    return response.json();
  };
  const warehouses = parseWarehouses(await get(WAREHOUSES_URL));
  return { warehouses, delivery: parseDelivery(await get(PINCODE_DELIVERY_URL), warehouses) };
}

// ---- JSON import and export of the Pincode Master ----

/** One imported pincode: its place, and its delivery settings when the row has them. */
export interface ImportRow {
  pincode: string;
  place: PlaceRecord;
  delivery?: Omit<PincodeDelivery, 'updatedAt'>;
}

export interface ParsedImport {
  rows: ImportRow[];
  /** Rows that were wrong, with the reason; the first few are shown. */
  invalid: string[];
  /** The same pincode more than once in the file: only the first is used. */
  repeated: number;
}

export const MAX_IMPORT_ROWS = 25_000;

/**
 * Reads an import file. Accepted shapes:
 * 1. The Pincode Master file: `{ "fields": ["district", "state", ...], "records": { "560001": ["Bengaluru Urban", "Karnataka"] } }`.
 * 2. A list of pincodes, or `{ "pincodes": [...] }` (the Export file): objects with pincode, district and state, and
 *    optionally locationName or postOffice, city, warehouseId, distanceKm, deliveryDays and availability.
 * Throws when the file has neither shape, so nothing is imported from a wrong file.
 */
export function parseImport(data: unknown, warehouses: readonly Warehouse[]): ParsedImport {
  const raw = toObjects(data);
  if (raw.length > MAX_IMPORT_ROWS) throw new Error(`The file has ${raw.length.toLocaleString('en-IN')} rows; import at most ${MAX_IMPORT_ROWS.toLocaleString('en-IN')} at a time.`);
  const rows: ImportRow[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  let repeated = 0;
  raw.forEach((item, i) => {
    const text = (k: string) => (item[k] === undefined || item[k] === null ? '' : String(item[k]).trim());
    const code = text('pincode');
    const where = `Row ${i + 1}${code ? ` (${code})` : ''}`;
    if (!PINCODE_PATTERN.test(code)) return void invalid.push(`${where}: not a valid 6-digit Indian pincode.`);
    if (!text('district') || !text('state')) return void invalid.push(`${where}: district and state are required.`);
    if (seen.has(code)) return void repeated++;
    seen.add(code);
    const place: PlaceRecord = { district: text('district'), state: text('state') };
    for (const k of ['locationName', 'postOffice', 'city'] as const) if (text(k)) place[k] = text(k);
    const row: ImportRow = { pincode: code, place };
    const warehouseText = text('warehouseId') || text('warehouse');
    if (warehouseText) {
      const warehouse = warehouses.find((w) => w.id.toLowerCase() === warehouseText.toLowerCase() || w.name.toLowerCase() === warehouseText.toLowerCase());
      const status = (text('availability') || text('status') || 'active').toLowerCase();
      const problem = !warehouse ? `unknown warehouse "${warehouseText}".` : checkDistance(item['distanceKm']) ?? checkDays(item['deliveryDays']) ?? (isAvailability(status) ? null : 'availability must be Active or Inactive.');
      if (problem) return void invalid.push(`${where}: ${problem}`);
      row.delivery = { warehouseId: warehouse!.id, distanceKm: Number(item['distanceKm']), deliveryDays: Number(item['deliveryDays']), status: status as Availability };
    }
    rows.push(row);
  });
  return { rows, invalid, repeated };
}

function toObjects(data: unknown): Record<string, unknown>[] {
  const file = data as Record<string, unknown> | null;
  const list = Array.isArray(data) ? data : Array.isArray(file?.['pincodes']) ? (file!['pincodes'] as unknown[]) : null;
  if (list) {
    if (!list.every((r) => r && typeof r === 'object' && !Array.isArray(r))) throw new Error('Every entry of the list must be an object with pincode, district and state.');
    return list as Record<string, unknown>[];
  }
  const fields = file?.['fields'];
  const records = file?.['records'];
  if (Array.isArray(fields) && fields.includes('district') && fields.includes('state') && records && typeof records === 'object' && !Array.isArray(records)) {
    return Object.entries(records as Record<string, unknown>).map(([pincode, values]) => {
      const row: Record<string, unknown> = { pincode };
      if (Array.isArray(values) && values.length === fields.length) fields.forEach((f, i) => (row[String(f)] = values[i]));
      return row;
    });
  }
  throw new Error('This is not a Pincode Master file. Use the Pincode Master JSON format or a list of pincodes with district and state.');
}

/** The Export file: warehouses and every pincode with its delivery settings. It can be imported again. */
export function exportFile(master: PincodeMaster, state: DirectoryState): object {
  const pincodes = master.codes().map((code) => {
    const service = serviceOf(master, state, code)!;
    const { place, delivery } = service;
    return {
      pincode: code,
      locationName: locationLabel(place),
      ...(place.postOffice ? { postOffice: place.postOffice } : {}),
      city: cityOf(place),
      district: place.district,
      state: place.state,
      country: place.country,
      ...(delivery ? { warehouseId: delivery.warehouseId, distanceKm: delivery.distanceKm, deliveryDays: delivery.deliveryDays, availability: delivery.status } : {}),
    };
  });
  return { version: 1, exportedAt: new Date().toISOString(), warehouses: state.warehouses.map(({ updatedAt: _u, ...w }) => w), pincodes };
}

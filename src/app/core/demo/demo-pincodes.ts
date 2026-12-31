/**
 * Demo store for Warehouse Master and the centralised Pincode Master, and the delivery quote customers get.
 * Starts from the JSON files (see core/delivery/pincode-directory.ts); administrators' changes are kept in the
 * demo database with everything else.
 */
import deliverySettings from '../../../../server/config/delivery.json';
import { DELIVERY_ZONES, zoneFor } from '../config/delivery-zones';
import { PincodeMaster, PlaceRecord, loadPincodeMaster } from '../data/pincode-master';
import {
  DirectoryState, PINCODE_MESSAGES, PincodeDelivery, Warehouse, checkDays, checkDistance, cityOf, expectedDate,
  isAvailability, loadSeed, locationLabel, parseImport, serviceOf,
} from '../delivery/pincode-directory';
import { DeliveryQuote } from '../models/delivery.model';
import { findState } from '../tax/gst-states';
import { PINCODE_PATTERN } from '../utils/validators';
import { DemoError, DemoRecord } from './demo-admin';

export interface DirectoryData {
  directory?: DirectoryState;
  /** The old Bangalore and Chennai masters; moved into the Pincode Master on first use, then removed. */
  locations?: DemoRecord[];
}

const fail = (message: string, status = 400): never => {
  throw new DemoError(status, 'REJECTED', message);
};

// Same estimate as scripts/build-pincode-delivery.mjs and the server: straight line between coordinates x 1.3.
const ROAD_FACTOR = 1.3;
const OLD_WAREHOUSE = '560001';
type Coords = Record<string, [number, number, string, string]>;
let coordinates: Promise<Coords> | null = null;
const coords = () => (coordinates ??= import('../../../../server/data/pincodes.json').then((m) => m.default as unknown as Coords));

function straightKm([lat1, lon1]: readonly [number, number, ...unknown[]], [lat2, lon2]: readonly [number, number, ...unknown[]]): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** Road distance estimate between two pincodes, or null when either has no coordinates. */
async function estimateKm(from: string, to: string): Promise<number | null> {
  if (from === to) return 0;
  const all = await coords();
  return all[from] && all[to] ? Math.round(straightKm(all[from], all[to]) * ROAD_FACTOR) : null;
}

/** Suggested days for a distance: the slab of server/config/delivery.json. Administrators can change it. */
const slabDays = (km: number) => (deliverySettings.slabs.find((s) => km <= s.maxKm) ?? deliverySettings.slabs.at(-1)!).days;

/** The directory, created from the JSON files the first time it is needed. */
export async function ensureDirectory(db: DirectoryData): Promise<DirectoryState> {
  if (db.directory) return db.directory;
  const seed = await loadSeed();
  const state: DirectoryState = { warehouses: seed.warehouses, delivery: seed.delivery, places: {}, removed: [] };
  if (db.locations?.length) await migrateOldMasters(db.locations, state);
  delete db.locations;
  return (db.directory = state);
}

/**
 * Keeps what administrators changed in the old Bangalore and Chennai masters. Values still equal to what those
 * masters generated (distance from 560001, its slab's days) take the new warehouse's values instead.
 */
async function migrateOldMasters(old: DemoRecord[], state: DirectoryState): Promise<void> {
  const master = await loadPincodeMaster();
  const listed = new Set(old.map((l) => String(l['pincode'])));
  for (const code of Object.keys(state.delivery)) if (!listed.has(code)) delete state.delivery[code]; // deleted there
  for (const l of old) {
    const code = String(l['pincode']);
    const warehouseId = l['city'] === 'Chennai' ? 'WH-CHN' : 'WH-BLR';
    const generatedKm = await estimateKm(OLD_WAREHOUSE, code);
    const seed = state.delivery[code];
    const keptKm = !seed || l['distanceKm'] !== generatedKm;
    const keptDays = !seed || generatedKm === null || l['deliveryDays'] !== slabDays(generatedKm);
    state.delivery[code] = {
      warehouseId,
      distanceKm: keptKm ? Number(l['distanceKm']) : seed.distanceKm,
      deliveryDays: keptDays ? Number(l['deliveryDays']) : seed.deliveryDays,
      status: l['status'] === 'inactive' ? 'inactive' : 'active',
    };
    const place = master.lookup(code);
    const district = place?.district ?? String(l['city']);
    const name = String(l['locationName'] ?? '').trim();
    if (!place || (name && name !== `${district} ${code}`)) {
      state.places[code] = { district, state: place?.state ?? (l['city'] === 'Chennai' ? 'Tamil Nadu' : 'Karnataka'), ...(name ? { locationName: name } : {}) };
    }
  }
}

async function mergedMaster(state: DirectoryState): Promise<PincodeMaster> {
  return (await loadPincodeMaster()).withOverlay(state);
}

/** What the customer's pincode gets: only active pincodes of an active warehouse are serviceable. */
export async function quoteFor(db: DirectoryData, pincode: string): Promise<DeliveryQuote> {
  const code = pincode.trim();
  if (!code) return { pincode: code, serviceable: false, message: PINCODE_MESSAGES.required };
  if (!PINCODE_PATTERN.test(code)) return { pincode: code, serviceable: false, message: PINCODE_MESSAGES.format };
  let service;
  try {
    const state = await ensureDirectory(db);
    service = serviceOf(await mergedMaster(state), state, code);
  } catch (error) {
    console.error(error);
    return { pincode: code, serviceable: false, message: 'Could not check this pincode just now. Please try again.' };
  }
  if (!service || service.status === 'unassigned') return { pincode: code, serviceable: false, message: PINCODE_MESSAGES.notServiceable };
  if (service.status === 'inactive') return { pincode: code, serviceable: false, message: PINCODE_MESSAGES.unavailable };
  const { place, delivery, warehouse } = service;
  const days = delivery!.deliveryDays;
  // The charge depends on the location only (config/delivery-zones.ts), separate from the warehouse assignment.
  const zone = zoneFor(place.district);
  const { charge } = DELIVERY_ZONES[zone];
  const city = cityOf(place);
  const date = new Date();
  date.setDate(date.getDate() + days);
  return {
    pincode: code,
    serviceable: true,
    zone,
    locationName: locationLabel(place),
    ...(place.postOffice ? { postOffice: place.postOffice } : {}),
    city,
    district: place.district,
    ...(place.state ? { state: place.state } : {}),
    warehouseId: warehouse!.id,
    warehouseName: warehouse!.name,
    warehouseCity: warehouse!.city,
    distanceKm: delivery!.distanceKm,
    message: `Delivery available to ${[city, place.state].filter(Boolean).join(', ')} within ${days} day${days === 1 ? '' : 's'}.`,
    standardCharge: charge,
    charge,
    freeEligible: false,
    days,
    estimatedDate: date.toISOString(),
  };
}

/** The order's record of where it goes and which warehouse sends it. Saved once, when the order is placed. */
export function orderDelivery(quote: DeliveryQuote, placedAt: string) {
  return {
    pincode: quote.pincode,
    ...(quote.city ? { city: quote.city } : {}),
    ...(quote.district ? { district: quote.district } : {}),
    ...(quote.state ? { state: quote.state } : {}),
    ...(quote.warehouseId ? { warehouseId: quote.warehouseId, warehouseName: quote.warehouseName, warehouseCity: quote.warehouseCity } : {}),
    distanceKm: quote.distanceKm ?? 0,
    days: quote.days!,
    expectedDate: expectedDate(quote.days!, placedAt),
  };
}

/** Changes of the overlay (added, edited and deleted places), for customer screens. */
export async function overlayFor(db: DirectoryData) {
  const { places, removed } = await ensureDirectory(db);
  return { places, removed };
}

// ---- Admin console ----

const text = (value: unknown) => (value === undefined || value === null ? '' : String(value).trim());

function warehouseFrom(body: DemoRecord, master: PincodeMaster, list: readonly Warehouse[], id?: string): Omit<Warehouse, 'id'> {
  const name = text(body['name']);
  if (!name || name.length > 60) fail('Enter the warehouse name (up to 60 characters).');
  if (list.some((w) => w.id !== id && w.name.toLowerCase() === name.toLowerCase())) fail(`A warehouse named ${name} already exists.`, 409);
  const city = text(body['city']);
  if (!city) fail('Enter the city.');
  const state = findState(text(body['state']));
  if (!state) fail('Choose a state of India.');
  const pincode = text(body['pincode']);
  if (!PINCODE_PATTERN.test(pincode)) fail('Enter the warehouse pincode as 6 digits.');
  if (!master.lookup(pincode)) fail(`Pincode ${pincode} is not in the Pincode Master.`);
  if (!isAvailability(body['status'])) fail('Choose Active or Inactive.');
  return { name, city, state: state!.name, country: 'India', pincode, status: body['status'], updatedAt: new Date().toISOString() };
}

function newWarehouseId(city: string, list: readonly Warehouse[]): string {
  const base = `WH-${(city.replace(/[^a-z]/gi, '').slice(0, 3) || 'NEW').toUpperCase()}`;
  let id = base;
  for (let n = 2; list.some((w) => w.id === id); n++) id = `${base}${n}`;
  return id;
}

/** Delivery settings from a form or bulk action; null when the pincode is left without a warehouse. */
function deliveryFrom(body: DemoRecord, state: DirectoryState): PincodeDelivery | null {
  const warehouseId = text(body['warehouseId']);
  if (!warehouseId) return null;
  const warehouse = state.warehouses.find((w) => w.id === warehouseId) ?? fail('Choose a warehouse from Warehouse Master.');
  const problem = checkDistance(body['distanceKm']) ?? checkDays(body['deliveryDays']);
  if (problem) fail(problem);
  if (!isAvailability(body['status'])) fail('Choose Active or Inactive availability.');
  if (body['status'] === 'active' && warehouse.status !== 'active') fail(`${warehouse.name} is inactive. Choose an active warehouse, or set availability to Inactive.`);
  return { warehouseId, distanceKm: Number(body['distanceKm']), deliveryDays: Number(body['deliveryDays']), status: body['status'], updatedAt: new Date().toISOString() };
}

function placeFrom(body: DemoRecord): PlaceRecord {
  const district = text(body['district']);
  if (!district) fail('Enter the district.');
  const state = findState(text(body['state']));
  if (!state) fail('Choose a state of India.');
  const place: PlaceRecord = { district, state: state!.name };
  for (const k of ['locationName', 'postOffice', 'city'] as const) if (text(body[k])) place[k] = text(body[k]).slice(0, 80);
  return place;
}

/** Saves a place, keeping only what differs from the file for pincodes the file has. */
function putPlace(master: PincodeMaster, state: DirectoryState, code: string, place: PlaceRecord): void {
  const original = master.original(code);
  // Values equal to what would be shown anyway are not stored.
  if (place.locationName === `${place.district} ${code}` || place.locationName === place.postOffice) delete place.locationName;
  if (place.city === place.district) delete place.city;
  const same = original && original.district === place.district && original.state === place.state && !place.locationName && !place.city && (place.postOffice ?? '') === (original.postOffice ?? '');
  if (same) delete state.places[code];
  else state.places[code] = place;
  state.removed = state.removed.filter((c) => c !== code);
}

/** Returns `undefined` when the request is not for the warehouse or pincode masters. The caller saves `db`. */
export async function handleDirectory(db: DirectoryData, method: string, path: string, body: DemoRecord, query: URLSearchParams): Promise<{ result: unknown } | undefined> {
  if (!path.startsWith('/admin/warehouses') && !path.startsWith('/admin/pincodes')) return undefined;
  const state = await ensureDirectory(db);
  const master = await mergedMaster(state);

  const warehouse = path.match(/^\/admin\/warehouses(?:\/([^/]+))?$/);
  if (warehouse) {
    const id = warehouse[1] ? decodeURIComponent(warehouse[1]) : undefined;
    const current = id ? state.warehouses.find((w) => w.id === id) ?? fail('Warehouse not found.', 404) : undefined;
    if (method === 'GET') return { result: current ?? state.warehouses };
    if (method === 'DELETE') fail('Warehouses cannot be deleted; set them to Inactive instead.', 405);
    const values = warehouseFrom(body, master, state.warehouses, id);
    const saved: Warehouse = { ...values, id: id ?? newWarehouseId(values.city, state.warehouses) };
    state.warehouses = current ? state.warehouses.map((w) => (w.id === id ? saved : w)) : [...state.warehouses, saved];
    return { result: saved };
  }

  if (path === '/admin/pincodes' && method === 'GET') return { result: state };

  if (path === '/admin/pincodes/estimate') {
    const from = state.warehouses.find((w) => w.id === query.get('warehouseId')) ?? fail('Choose a warehouse first.');
    const to = text(query.get('pincode'));
    const km = await estimateKm(from.pincode, to);
    if (km === null) fail(`There are no coordinates for ${to} or ${from.pincode}, so the distance cannot be estimated. Enter it yourself.`, 422);
    return { result: { distanceKm: km, deliveryDays: slabDays(km!) } };
  }

  if (path === '/admin/pincodes/assign' && method === 'POST') {
    const codes: string[] = Array.isArray(body['pincodes']) ? body['pincodes'].map(String) : [];
    if (!codes.length) fail('Choose at least one pincode.');
    if (codes.length > 25_000) fail('Assign at most 25,000 pincodes at a time.');
    const fixedKm = body['distance'] === 'estimate' ? null : body['distance'];
    const settings = deliveryFrom({ ...body, distanceKm: fixedKm ?? 0 }, state) ?? fail('Choose a warehouse.');
    const from = state.warehouses.find((w) => w.id === settings.warehouseId)!;
    const skipped: string[] = [];
    let assigned = 0;
    for (const code of codes) {
      if (!master.lookup(code)) {
        skipped.push(code);
        continue;
      }
      const km = fixedKm === null ? await estimateKm(from.pincode, code) : Number(fixedKm);
      if (km === null) {
        skipped.push(code);
        continue;
      }
      state.delivery[code] = { ...settings, distanceKm: km };
      assigned++;
    }
    return { result: { assigned, skipped } };
  }

  if (path === '/admin/pincodes/import' && method === 'POST') {
    let parsed;
    try {
      parsed = parseImport(body['data'], state.warehouses);
    } catch (error) {
      return fail((error as Error).message);
    }
    let added = 0;
    let updated = 0;
    let duplicates = 0;
    const now = new Date().toISOString();
    for (const row of parsed.rows) {
      if (master.lookup(row.pincode)) {
        // Already in the master: its place is kept (no duplicate record); delivery settings in the file are applied.
        if (row.delivery) {
          state.delivery[row.pincode] = { ...row.delivery, updatedAt: now };
          updated++;
        } else duplicates++;
        continue;
      }
      putPlace(master, state, row.pincode, row.place);
      if (row.delivery) state.delivery[row.pincode] = { ...row.delivery, updatedAt: now };
      added++;
    }
    const total = (await mergedMaster(state)).size;
    return { result: { added, updated, duplicates, repeated: parsed.repeated, invalid: parsed.invalid.length, problems: parsed.invalid.slice(0, 5), total } };
  }

  if (path === '/admin/pincodes' && method === 'POST') {
    const code = text(body['pincode']);
    if (!PINCODE_PATTERN.test(code)) fail('Enter a valid 6-digit Indian pincode.');
    if (master.lookup(code)) fail(`Pincode ${code} already exists in the Pincode Master. Edit it instead.`, 409);
    const place = placeFrom(body);
    const delivery = deliveryFrom(body, state);
    putPlace(master, state, code, place);
    if (delivery) state.delivery[code] = delivery;
    else delete state.delivery[code];
    return { result: { pincode: code } };
  }

  const one = path.match(/^\/admin\/pincodes\/(\d{6})$/);
  if (one) {
    const code = one[1];
    const service = serviceOf(master, state, code) ?? fail(`Pincode ${code} is not in the Pincode Master.`, 404);
    if (method === 'GET') return { result: service };
    if (method === 'DELETE') {
      delete state.places[code];
      delete state.delivery[code];
      if (master.inDataset(code)) state.removed = [...new Set([...state.removed, code])];
      return { result: {} };
    }
    const place = placeFrom(body);
    const delivery = deliveryFrom(body, state);
    putPlace(master, state, code, place);
    if (delivery) state.delivery[code] = delivery;
    else delete state.delivery[code];
    return { result: { pincode: code } };
  }
  return fail('Not found.', 404);
}

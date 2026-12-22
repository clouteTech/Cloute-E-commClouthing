import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SERVER_ROOT, config } from './config.js';
import { addDays } from './dates.js';
<<<<<<< HEAD
=======
import { transaction } from './db.js';
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
import { PATTERNS } from './http.js';

/** pincode -> [latitude, longitude, district, state] */
const PINCODES = JSON.parse(readFileSync(join(SERVER_ROOT, 'data/pincodes.json'), 'utf8'));

export function straightLineKm([lat1, lon1], [lat2, lon2]) {
  const rad = (d) => (d * Math.PI) / 180;
  const h = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export function assertWarehouse() {
  if (!PINCODES[config.warehousePincode]) throw new Error(`WAREHOUSE_PINCODE ${config.warehousePincode} is not a known pincode`);
}

<<<<<<< HEAD
/** Delivery availability, charge and time for a pincode and an order amount (after discounts). */
export function quote(pincode, amount = 0, from = new Date()) {
=======
export const CITIES = { bangalore: { name: 'Bangalore', state: 'Karnataka' }, chennai: { name: 'Chennai', state: 'Tamil Nadu' } };

/**
 * Delivery availability, charge and time for a pincode and an order amount (after discounts).
 * The pincode must be an Active row of the Bangalore Master or Chennai Master; distance and delivery days come from that row.
 */
export function quote(db, pincode, amount = 0, from = new Date()) {
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  const code = String(pincode ?? '').trim();
  const no = (reason, message, extra = {}) => ({ pincode: code, serviceable: false, reason, message, ...extra });

  if (!PATTERNS.pincode.test(code)) return no('INVALID', 'Enter a valid 6-digit pincode.');
<<<<<<< HEAD
  const place = PINCODES[code];
  if (!place) return no('UNKNOWN', `We could not find pincode ${code}. Please check it.`);

  const [lat, lon, district, state] = place;
  const known = { district, state };
  const warehouse = PINCODES[config.warehousePincode];
  const distanceKm = code === config.warehousePincode ? 0 : Math.round(straightLineKm(warehouse, [lat, lon]) * config.roadFactor);
  const slab = config.slabs.find((s) => distanceKm <= s.maxKm);
  if (!slab || config.blockedPrefixes.some((prefix) => code.startsWith(prefix))) {
    return no('OUT_OF_RANGE', `Sorry, delivery is not available for pincode ${code} yet.`, { ...known, distanceKm });
  }

  const free = amount >= config.freeDeliveryFrom && distanceKm <= config.freeDeliveryMaxKm;
  return {
    pincode: code,
    serviceable: true,
    ...known,
=======
  const row = db.prepare('SELECT * FROM delivery_locations WHERE pincode = ?').get(code);
  if (!row || row.status !== 'active') return no('NOT_AVAILABLE', 'Delivery Not Available');

  const distanceKm = row.distance_km;
  const days = row.delivery_days;
  const slab = config.slabs.find((s) => distanceKm <= s.maxKm) ?? config.slabs.at(-1);
  const free = amount >= config.freeDeliveryFrom && distanceKm <= config.freeDeliveryMaxKm;
  const state = Object.values(CITIES).find((c) => c.name === row.city)?.state;
  return {
    pincode: code,
    serviceable: true,
    city: row.city,
    locationName: row.location_name,
    district: row.location_name,
    state,
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    distanceKm,
    charge: free ? 0 : slab.charge,
    standardCharge: slab.charge,
    // Lets the storefront apply the same free-delivery rule to the current bag.
    freeEligible: distanceKm <= config.freeDeliveryMaxKm,
    freeFrom: config.freeDeliveryFrom,
<<<<<<< HEAD
    days: slab.days,
    estimatedDate: addDays(from, slab.days),
    message: `Delivery available: about ${distanceKm} km, ${slab.days} day${slab.days > 1 ? 's' : ''}.`,
  };
}

=======
    days,
    estimatedDate: addDays(from, days),
    message: `Delivery available to ${row.location_name}, ${row.city}: about ${distanceKm} km, ${days} day${days > 1 ? 's' : ''}.`,
  };
}

/**
 * Fills the Bangalore and Chennai masters the first time the database is used, from the bundled pincode list,
 * so the store can deliver straight away. After that the administrator owns the data: nothing is ever re-added.
 */
export function seedDeliveryLocations(db) {
  const marker = 'seed:delivery-locations';
  if (db.prepare('SELECT 1 FROM schema_migrations WHERE name = ?').get(marker)) return;
  const warehouse = PINCODES[config.warehousePincode];
  const insert = db.prepare(
    'INSERT OR IGNORE INTO delivery_locations (city, location_name, pincode, distance_km, delivery_days, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  );
  const now = new Date().toISOString();
  transaction(db, () => {
    for (const [pincode, [lat, lon, district]] of Object.entries(PINCODES)) {
      const city = /^Bengaluru/.test(district) ? 'Bangalore' : district === 'Chennai' ? 'Chennai' : null;
      if (!city) continue;
      const distanceKm = pincode === config.warehousePincode ? 0 : Math.round(straightLineKm(warehouse, [lat, lon]) * config.roadFactor);
      const slab = config.slabs.find((s) => distanceKm <= s.maxKm) ?? config.slabs.at(-1);
      insert.run(city, `${district} ${pincode}`, pincode, distanceKm, slab.days, 'active', now, now);
    }
    db.prepare('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)').run(marker, now);
  });
}

>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
export const policy = () => ({
  freeFrom: config.freeDeliveryFrom,
  freeMaxKm: config.freeDeliveryMaxKm,
  maxKm: config.slabs.at(-1).maxKm,
  slabs: config.slabs,
});

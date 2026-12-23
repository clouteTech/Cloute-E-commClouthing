import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SERVER_ROOT, config } from './config.js';
import { addDays } from './dates.js';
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

/** Delivery availability, charge and time for a pincode and an order amount (after discounts). */
export function quote(pincode, amount = 0, from = new Date()) {
  const code = String(pincode ?? '').trim();
  const no = (reason, message, extra = {}) => ({ pincode: code, serviceable: false, reason, message, ...extra });

  if (!PATTERNS.pincode.test(code)) return no('INVALID', 'Enter a valid 6-digit pincode.');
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
    distanceKm,
    charge: free ? 0 : slab.charge,
    standardCharge: slab.charge,
    // Lets the storefront apply the same free-delivery rule to the current bag.
    freeEligible: distanceKm <= config.freeDeliveryMaxKm,
    freeFrom: config.freeDeliveryFrom,
    days: slab.days,
    estimatedDate: addDays(from, slab.days),
    message: `Delivery available: about ${distanceKm} km, ${slab.days} day${slab.days > 1 ? 's' : ''}.`,
  };
}

export const policy = () => ({
  freeFrom: config.freeDeliveryFrom,
  freeMaxKm: config.freeDeliveryMaxKm,
  maxKm: config.slabs.at(-1).maxKm,
  slabs: config.slabs,
});

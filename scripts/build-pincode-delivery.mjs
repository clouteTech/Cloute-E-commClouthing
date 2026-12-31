/**
 * Builds public/assets/data/pincode-delivery.json: the starting delivery configuration of the Pincode Master.
 * It lists the pincodes the old Bangalore and Chennai masters held (districts Bengaluru Urban, Bengaluru Rural and
 * Chennai), each assigned to the warehouse of its city, with
 *   - distanceKm: straight-line distance between the two pincodes' coordinates (server/data/pincodes.json) x 1.3 for
 *     roads, the same estimate the old masters and the server use;
 *   - deliveryDays: the days of that distance's slab in server/config/delivery.json.
 * Every other pincode stays unassigned (not serviceable) until an administrator assigns it.
 *
 * Run: node scripts/build-pincode-delivery.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const coords = read('server/data/pincodes.json');
const { slabs } = read('server/config/delivery.json');
const { warehouses } = read('public/assets/data/warehouses.json');
const ROAD_FACTOR = 1.3;

const warehouseFor = (district) =>
  /^Bengaluru/.test(district) ? warehouses.find((w) => w.id === 'WH-BLR') : district === 'Chennai' ? warehouses.find((w) => w.id === 'WH-CHN') : null;

const rad = (d) => (d * Math.PI) / 180;
function km([lat1, lon1], [lat2, lon2]) {
  const h = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

const records = {};
for (const [pincode, [lat, lon, district]] of Object.entries(coords)) {
  const warehouse = warehouseFor(district);
  if (!warehouse) continue;
  const distanceKm = pincode === warehouse.pincode ? 0 : Math.round(km(coords[warehouse.pincode], [lat, lon]) * ROAD_FACTOR);
  const slab = slabs.find((s) => distanceKm <= s.maxKm) ?? slabs.at(-1);
  records[pincode] = { warehouseId: warehouse.id, distanceKm, deliveryDays: slab.days, status: 'active' };
}

const sorted = Object.fromEntries(Object.entries(records).sort(([a], [b]) => a.localeCompare(b)));
const file = {
  version: 1,
  source: 'Built by scripts/build-pincode-delivery.mjs. Distances are estimates from pincode coordinates; administrators can change them.',
  records: sorted,
};
const body = JSON.stringify(file).replace(/\},"/g, '},\n"');
writeFileSync(new URL('public/assets/data/pincode-delivery.json', root), body + '\n');
const count = (id) => Object.values(sorted).filter((r) => r.warehouseId === id).length;
console.log(`pincode-delivery.json: ${Object.keys(sorted).length} pincodes (WH-BLR ${count('WH-BLR')}, WH-CHN ${count('WH-CHN')})`);

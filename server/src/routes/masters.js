import { authenticate } from '../auth.js';
import { CITIES } from '../delivery.js';
import { HttpError, PATTERNS, readJson, send, text } from '../http.js';

/** Pincodes that can belong to each city master. A Bangalore pincode starts 560-562, a Chennai one 600-603. */
const PREFIXES = { Bangalore: /^56[0-2]\d{3}$/, Chennai: /^60[0-3]\d{3}$/ };
const PREFIX_HINT = { Bangalore: '560, 561 or 562', Chennai: '600, 601, 602 or 603' };

const toLocation = (row) => ({
  id: row.id,
  city: row.city,
  locationName: row.location_name,
  pincode: row.pincode,
  distanceKm: row.distance_km,
  deliveryDays: row.delivery_days,
  status: row.status,
  updatedAt: row.updated_at,
});

/** Checks one delivery location and returns the values to store. Everything is validated again here, whatever the browser sent. */
export function locationInput(body, city) {
  const locationName = text(body, 'locationName', { max: 80 });
  const pincode = typeof body.pincode === 'string' ? body.pincode.trim() : '';
  if (!PATTERNS.pincode.test(pincode)) throw new HttpError(400, 'Enter a valid 6-digit pincode.');
  if (!PREFIXES[city].test(pincode)) throw new HttpError(400, `${city} pincodes start with ${PREFIX_HINT[city]}.`);
  const { distanceKm, deliveryDays } = body;
  if (typeof distanceKm !== 'number' || !Number.isFinite(distanceKm) || distanceKm < 0 || distanceKm > 2500 || Math.abs(distanceKm * 10 - Math.round(distanceKm * 10)) > 1e-9) {
    throw new HttpError(400, 'Enter a valid distance in km (0 to 2500, one decimal at most).');
  }
  if (!Number.isInteger(deliveryDays) || deliveryDays < 1 || deliveryDays > 30) throw new HttpError(400, 'Enter estimated delivery days as a whole number from 1 to 30.');
  if (!['active', 'inactive'].includes(body.status)) throw new HttpError(400, 'Choose delivery availability: Active or Inactive.');
  return { locationName, pincode, distanceKm, deliveryDays, status: body.status };
}

export function masterRoutes({ db }) {
  const admin = (req) => {
    const user = authenticate(db, req);
    if (user.role !== 'admin') throw new HttpError(403, 'Administrator access is required.', 'FORBIDDEN');
    return user;
  };
  const cityOf = (slug) => {
    const city = CITIES[slug]?.name;
    if (!city) throw new HttpError(404, 'Master not found.');
    return city;
  };
  const find = (city, id) => {
    const row = db.prepare('SELECT * FROM delivery_locations WHERE id = ? AND city = ?').get(id, city);
    if (!row) throw new HttpError(404, 'Location not found.');
    return row;
  };
  /** One pincode exists once across both cities. */
  const assertFree = (pincode, exceptId = -1) => {
    const taken = db.prepare('SELECT city FROM delivery_locations WHERE pincode = ? AND id <> ?').get(pincode, exceptId);
    if (taken) throw new HttpError(409, `Pincode ${pincode} already exists in the ${taken.city} master.`, 'DUPLICATE');
  };

  return [
    ['GET', '/api/admin/masters/:city', (req, res, { city }) => {
      admin(req);
      send(res, 200, db.prepare('SELECT * FROM delivery_locations WHERE city = ? ORDER BY pincode').all(cityOf(city)).map(toLocation));
    }],
    ['GET', '/api/admin/masters/:city/:id', (req, res, { city, id }) => {
      admin(req);
      send(res, 200, toLocation(find(cityOf(city), id)));
    }],
    ['POST', '/api/admin/masters/:city', async (req, res, { city }) => {
      admin(req);
      const name = cityOf(city);
      const input = locationInput(await readJson(req), name);
      assertFree(input.pincode);
      const now = new Date().toISOString();
      const { lastInsertRowid } = db.prepare(
        'INSERT INTO delivery_locations (city, location_name, pincode, distance_km, delivery_days, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(name, input.locationName, input.pincode, input.distanceKm, input.deliveryDays, input.status, now, now);
      send(res, 201, toLocation(find(name, lastInsertRowid)));
    }],
    ['PUT', '/api/admin/masters/:city/:id', async (req, res, { city, id }) => {
      admin(req);
      const name = cityOf(city);
      const row = find(name, id);
      const input = locationInput(await readJson(req), name);
      assertFree(input.pincode, row.id);
      db.prepare('UPDATE delivery_locations SET location_name = ?, pincode = ?, distance_km = ?, delivery_days = ?, status = ?, updated_at = ? WHERE id = ?')
        .run(input.locationName, input.pincode, input.distanceKm, input.deliveryDays, input.status, new Date().toISOString(), row.id);
      send(res, 200, toLocation(find(name, row.id)));
    }],
    ['DELETE', '/api/admin/masters/:city/:id', (req, res, { city, id }) => {
      admin(req);
      db.prepare('DELETE FROM delivery_locations WHERE id = ?').run(find(cityOf(city), id).id);
      send(res, 204);
    }],
  ];
}

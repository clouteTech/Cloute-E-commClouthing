import { randomUUID } from 'node:crypto';
import { authenticate, createSession, createUser, endSession, passwordMatches, publicUser } from '../auth.js';
import { isDay, istDay } from '../dates.js';
import { HttpError, PATTERNS, readJson, send, text } from '../http.js';

const GENDERS = ['', 'Female', 'Male', 'Other', 'Prefer not to say'];
const AVATAR = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export const addressRow = (row) => {
  const { id, name, label, line, city, state, pincode, phone, email } = row;
  return { id, name, label, line, city, state, pincode, phone, email };
};

export function addressInput(body) {
  return {
    name: text(body, 'name', { max: 80 }),
    label: text(body, 'label', { max: 30 }),
    line: text(body, 'line', { max: 200 }),
    city: text(body, 'city', { max: 80 }),
    state: text(body, 'state', { max: 80 }),
    pincode: text(body, 'pincode', { pattern: PATTERNS.pincode }),
    phone: text(body, 'phone', { pattern: PATTERNS.mobile }),
    email: text(body, 'email', { optional: true, pattern: PATTERNS.email }),
  };
}

/** Inserts, or updates an address only if this user owns it. */
export function saveAddress(db, userId, id, input) {
  const values = Object.values(input);
  const own = id && db.prepare('SELECT 1 FROM addresses WHERE id = ? AND user_id = ?').get(id, userId);
  const addressId = own ? id : randomUUID();
  if (own) {
    db.prepare(`UPDATE addresses SET ${Object.keys(input).map((k) => `${k} = ?`).join(', ')} WHERE id = ? AND user_id = ?`)
      .run(...values, addressId, userId);
  } else {
    db.prepare(`INSERT INTO addresses (id, user_id, ${Object.keys(input).join(', ')}, created_at) VALUES (?, ?, ${values.map(() => '?').join(', ')}, ?)`)
      .run(addressId, userId, ...values, new Date().toISOString());
  }
  return { id: addressId, ...input };
}

export function accountRoutes({ db, catalogue, limiter }) {
  const ownAddress = (user, id) => {
    if (!db.prepare('SELECT 1 FROM addresses WHERE id = ? AND user_id = ?').get(id, user.id)) {
      throw new HttpError(404, 'That address no longer exists.');
    }
  };
  const wishlist = (user) =>
    db.prepare('SELECT product_id FROM wishlist WHERE user_id = ? ORDER BY created_at, rowid').all(user.id).map((r) => r.product_id);

  return [
    ['POST', '/api/auth/register', async (req, res) => {
      send(res, 201, createSession(db, await createUser(db, await readJson(req))));
    }],
    ['POST', '/api/auth/login', async (req, res) => {
      const body = await readJson(req);
      const email = String(body.email ?? '').trim().toLowerCase();
      const key = `${req.socket.remoteAddress}|${email}`;
      limiter.check(key);
      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
      if (!user || !(await passwordMatches(String(body.password ?? ''), user.password_hash))) {
        limiter.fail(key);
        throw new HttpError(401, 'Incorrect email or password.', 'INVALID_CREDENTIALS');
      }
      limiter.reset(key);
      send(res, 200, createSession(db, user));
    }],
    ['POST', '/api/auth/logout', (req, res) => {
      endSession(db, req);
      send(res, 204);
    }],
    ['GET', '/api/auth/me', (req, res) => {
      const user = authenticate(db, req);
      send(res, 200, { user: publicUser(user), expiresAt: user.expires_at });
    }],

    ['PATCH', '/api/account/profile', async (req, res) => {
      const user = authenticate(db, req);
      const body = { ...publicUser(user), ...(await readJson(req)) };
      const gender = String(body.gender ?? '');
      const dob = String(body.dateOfBirth ?? '');
      const avatar = body.avatar || null;
      if (!GENDERS.includes(gender)) throw new HttpError(400, 'Choose a valid gender.');
      if (dob && (!isDay(dob) || dob > istDay(new Date()))) throw new HttpError(400, 'Enter a valid date of birth.');
      if (avatar && (avatar.length > 200_000 || !AVATAR.test(avatar))) throw new HttpError(400, 'That photo could not be saved.');
      // Email and role are deliberately not updatable.
      db.prepare('UPDATE users SET name = ?, mobile = ?, gender = ?, date_of_birth = ?, avatar = ? WHERE id = ?').run(
        text(body, 'name', { max: 80 }),
        text(body, 'mobile', { optional: true, pattern: PATTERNS.mobile }),
        gender, dob, avatar, user.id,
      );
      send(res, 200, { user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(user.id)) });
    }],

    ['GET', '/api/addresses', (req, res) => {
      const user = authenticate(db, req);
      send(res, 200, db.prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY created_at, rowid').all(user.id).map(addressRow));
    }],
    ['POST', '/api/addresses', async (req, res) => {
      const user = authenticate(db, req);
      send(res, 201, saveAddress(db, user.id, null, addressInput(await readJson(req))));
    }],
    ['PUT', '/api/addresses/:id', async (req, res, { id }) => {
      const user = authenticate(db, req);
      const input = addressInput(await readJson(req));
      ownAddress(user, id);
      send(res, 200, saveAddress(db, user.id, id, input));
    }],
    ['DELETE', '/api/addresses/:id', (req, res, { id }) => {
      const user = authenticate(db, req);
      ownAddress(user, id);
      db.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?').run(id, user.id);
      send(res, 204);
    }],

    ['GET', '/api/wishlist', (req, res) => send(res, 200, wishlist(authenticate(db, req)))],
    ['PUT', '/api/wishlist/:id', (req, res, { id }) => {
      const user = authenticate(db, req);
      if (!catalogue.has(id)) throw new HttpError(404, 'Product not found.');
      db.prepare('INSERT OR IGNORE INTO wishlist (user_id, product_id, created_at) VALUES (?, ?, ?)').run(user.id, id, new Date().toISOString());
      send(res, 200, wishlist(user));
    }],
    ['DELETE', '/api/wishlist/:id', (req, res, { id }) => {
      const user = authenticate(db, req);
      db.prepare('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?').run(user.id, id);
      send(res, 200, wishlist(user));
    }],
  ];
}

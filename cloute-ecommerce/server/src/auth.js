import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { config } from './config.js';
import { HttpError, PATTERNS, text } from './http.js';

const derive = promisify(scrypt);
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt, 64)).toString('hex')}`;
}

export async function passwordMatches(password, stored) {
  const [salt, hash] = stored.split(':');
  const actual = await derive(password, Buffer.from(salt, 'hex'), 64);
  return timingSafeEqual(actual, Buffer.from(hash, 'hex'));
}

/** Public profile of a user row. Never includes the password hash. */
export const publicUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  mobile: row.mobile,
  gender: row.gender,
  dateOfBirth: row.date_of_birth,
  avatar: row.avatar ?? undefined,
  role: row.role,
  accountType: row.role === 'admin' ? 'CLOUTE administrator' : 'CLOUTE customer',
});

export async function createUser(db, input, role = 'customer') {
  const name = text(input, 'name', { max: 80 });
  const email = text(input, 'email', { pattern: PATTERNS.email }).toLowerCase();
  const mobile = text(input, 'mobile', { optional: true, pattern: PATTERNS.mobile });
  const password = typeof input.password === 'string' ? input.password : '';
  if (password.length < 8 || password.length > 200) throw new HttpError(400, 'Use a password of at least 8 characters.');

  const passwordHash = await hashPassword(password);
  const id = randomUUID();
  try {
    db.prepare('INSERT INTO users (id, name, email, mobile, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, name, email, mobile, role, passwordHash, new Date().toISOString());
  } catch (error) {
    if (String(error.message).includes('UNIQUE')) throw new HttpError(409, 'An account with this email already exists.', 'EMAIL_TAKEN');
    throw error;
  }
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

export function createSession(db, user) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = Date.now() + config.sessionHours * 3_600_000;
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(sha256(token), user.id, expiresAt);
  return { token, expiresAt, user: publicUser(user) };
}

const bearer = (req) => /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1];

export function authenticate(db, req) {
  const token = bearer(req);
  const user = token && db.prepare(
    'SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?',
  ).get(sha256(token), Date.now());
  if (!user) throw new HttpError(401, 'Please log in again.', 'UNAUTHENTICATED');
  return user;
}

export function endSession(db, req) {
  const token = bearer(req);
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
}

/** Slows password guessing: 10 failures per email and address in 15 minutes. */
export function createLoginLimiter(limit = 10, windowMs = 15 * 60_000) {
  const failures = new Map();
  const recent = (key) => (failures.get(key) ?? []).filter((at) => at > Date.now() - windowMs);
  return {
    check(key) {
      if (recent(key).length >= limit) throw new HttpError(429, 'Too many attempts. Try again in a few minutes.', 'RATE_LIMITED');
    },
    fail(key) {
      if (failures.size > 10_000) failures.clear();
      failures.set(key, [...recent(key), Date.now()]);
    },
    reset: (key) => failures.delete(key),
  };
}

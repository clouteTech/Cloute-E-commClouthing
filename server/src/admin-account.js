import { createUser } from './auth.js';

/** Creates the administrator once. Never changes the role or password of an existing account. */
export async function ensureAdmin(db, { name, email, password }) {
  if (!email || !password) return 'skipped';
  const existing = db.prepare('SELECT role FROM users WHERE email = ?').get(email.trim().toLowerCase());
  if (existing) return existing.role === 'admin' ? 'exists' : 'taken';
  await createUser(db, { name, email, password }, 'admin');
  return 'created';
}
